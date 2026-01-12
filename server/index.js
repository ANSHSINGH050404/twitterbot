import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { z } from "zod";
import {
  postTweet,
  postTweetWithMedia,
  postThread,
  replyToTweet,
  deleteTweet,
} from "./mcp.tool.js";

const server = new McpServer({
  name: "TwitterBot Server",
  version: "1.0.0",
});

// Tool 1: Simple hello tool
server.tool("hello", "A simple hello tool", {}, async () => {
  return {
    content: [{ type: "text", text: "Hello from MCP via SSE!" }],
  };
});

// Tool 2: Add two numbers
server.tool(
  "add_two_numbers",
  "Add two numbers together",
  {
    a: z.number().describe("First number"),
    b: z.number().describe("Second number"),
  },
  async ({ a, b }) => {
    const result = a + b;
    return {
      content: [
        {
          type: "text",
          text: `${a} + ${b} = ${result}`,
        },
      ],
    };
  }
);

// Tool 3: Post a tweet
server.tool(
  "post_tweet",
  "Post a tweet to Twitter",
  {
    text: z
      .string()
      .min(1)
      .max(280)
      .describe("The text content of the tweet (max 280 characters)"),
  },
  async ({ text }) => {
    try {
      const tweet = await postTweet(text);
      return {
        content: [
          {
            type: "text",
            text: `Tweet posted successfully!\nTweet ID: ${tweet.id}\nText: ${tweet.text}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error posting tweet: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool 4: Post a tweet with media
server.tool(
  "post_tweet_with_media",
  "Post a tweet with an image attachment",
  {
    text: z.string().min(1).max(280).describe("The text content of the tweet"),
    mediaPath: z.string().describe("Path to the image file to attach"),
  },
  async ({ text, mediaPath }) => {
    try {
      const tweet = await postTweetWithMedia(text, mediaPath);
      return {
        content: [
          {
            type: "text",
            text: `Tweet with media posted successfully!\nTweet ID: ${tweet.id}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error posting tweet with media: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool 5: Post a thread
server.tool(
  "post_thread",
  "Post a threaded series of tweets",
  {
    tweets: z
      .array(z.string().min(1).max(280))
      .describe("Array of tweet texts to post as a thread"),
  },
  async ({ tweets }) => {
    try {
      const tweetObjects = await postThread(tweets);
      return {
        content: [
          {
            type: "text",
            text: `Thread posted successfully!\nPosted ${tweetObjects.length} tweets.\nFirst tweet ID: ${tweetObjects[0].id}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error posting thread: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool 6: Reply to a tweet
server.tool(
  "reply_to_tweet",
  "Reply to an existing tweet",
  {
    tweetId: z.string().describe("ID of the tweet to reply to"),
    text: z.string().min(1).max(280).describe("Reply text"),
  },
  async ({ tweetId, text }) => {
    try {
      const tweet = await replyToTweet(tweetId, text);
      return {
        content: [
          {
            type: "text",
            text: `Reply posted successfully!\nReply ID: ${tweet.id}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error replying to tweet: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool 7: Delete a tweet
server.tool(
  "delete_tweet",
  "Delete one of your tweets",
  {
    tweetId: z.string().describe("ID of the tweet to delete"),
  },
  async ({ tweetId }) => {
    try {
      await deleteTweet(tweetId);
      return {
        content: [
          {
            type: "text",
            text: `Tweet ${tweetId} deleted successfully!`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error deleting tweet: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool 8: Get current time
server.tool(
  "get_current_time",
  "Get the current date and time",
  {},
  async () => {
    const now = new Date();
    return {
      content: [
        {
          type: "text",
          text: `Current time: ${now.toLocaleString()}`,
        },
      ],
    };
  }
);

const app = express();

// Add JSON middleware to parse tool call bodies
app.use(express.json());

let transport;

app.get("/sse", async (req, res) => {
  console.log("[SSE] New connection request");
  transport = new SSEServerTransport("/message", res);
  await server.connect(transport);
  console.log("[SSE] Transport connected and server ready");
});

app.post("/message", async (req, res) => {
  if (transport) {
    console.log("[POST] Message received");
    await transport.handlePostMessage(req, res);
  } else {
    console.error("[POST] Error: No active transport");
    res.status(404).json({ error: "No active transport" });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`MCP Server running on http://localhost:${PORT}`);
  console.log(`SSE Endpoint: http://localhost:${PORT}/sse`);
  console.log("\nAvailable tools:");
  console.log("  - hello: A simple hello tool");
  console.log("  - add_two_numbers: Add two numbers together");
  console.log("  - post_tweet: Post a tweet to Twitter");
  console.log("  - post_tweet_with_media: Post a tweet with an image");
  console.log("  - post_thread: Post a threaded series of tweets");
  console.log("  - reply_to_tweet: Reply to an existing tweet");
  console.log("  - delete_tweet: Delete one of your tweets");
  console.log("  - get_current_time: Get the current date and time");
});
