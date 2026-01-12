import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
const mcpClient = new Client({
  name: "TwitterBot Client",
  version: "1.0.0",
});

let mcpTools = [];
let geminiTools = [];

// Convert MCP tool format to Gemini function declaration format
function convertMCPToolToGemini(mcpTool) {
  const parameters = {
    type: "object",
    properties: {},
    required: [],
  };

  if (mcpTool.inputSchema?.properties) {
    parameters.properties = mcpTool.inputSchema.properties;
  }

  if (mcpTool.inputSchema?.required) {
    parameters.required = mcpTool.inputSchema.required;
  }

  return {
    name: mcpTool.name,
    description: mcpTool.description || "",
    parameters,
  };
}

// Initial demo function
async function main() {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(
      "Explain how AI works in a few words"
    );
    const response = await result.response;
    console.log("Initial Demo Response:");
    console.log(response.text());
    console.log("\n--- Connecting to MCP Server ---\n");

    // Connect to MCP and get tools
    await mcpClient.connect(
      new SSEClientTransport(new URL("http://localhost:3000/sse"))
    );
    
    mcpTools = (await mcpClient.listTools()).tools;
    console.log(`Connected! Available tools: ${mcpTools.map(t => t.name).join(", ")}\n`);

    // Convert MCP tools to Gemini format
    geminiTools = mcpTools.map(convertMCPToolToGemini);

    console.log("--- Starting Chat ---\n");
  } catch (error) {
    console.error("Error in main:", error.message);
    process.exit(1);
  }
}

await main();

const chatHistory = [];
const rl = createInterface({
  input,
  output,
});

async function chatloop() {
  try {
    const question = await rl.question("You: ");
    
    if (
      question.toLowerCase() === "exit" ||
      question.toLowerCase() === "quit"
    ) {
      console.log("Goodbye!");
      rl.close();
      process.exit(0);
    }

    if (!question.trim()) {
      await chatloop();
      return;
    }

    // Add user message to history
    chatHistory.push({
      role: "user",
      parts: [{ text: question }],
    });

    // Create model with tools
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      tools: geminiTools.length > 0 ? [{ functionDeclarations: geminiTools }] : undefined,
    });

    const chat = model.startChat({
      history: chatHistory.slice(0, -1), // Exclude the message we just added
    });

    let result = await chat.sendMessage(question);
    let response = result.response;

    // Handle function calls
    while (response.functionCalls() && response.functionCalls().length > 0) {
      console.log("\n[AI is using tools...]\n");
      
      const functionCalls = response.functionCalls();
      const functionResponses = [];

      for (const call of functionCalls) {
        console.log(`Calling tool: ${call.name}`);
        console.log(`Arguments: ${JSON.stringify(call.args, null, 2)}`);

        try {
          // Call the MCP tool
          const mcpResult = await mcpClient.callTool({
            name: call.name,
            arguments: call.args,
          });

          console.log(`Tool result: ${JSON.stringify(mcpResult, null, 2)}\n`);

          functionResponses.push({
            functionResponse: {
              name: call.name,
              response: mcpResult,
            },
          });
        } catch (error) {
          console.error(`Error calling tool ${call.name}:`, error.message);
          functionResponses.push({
            functionResponse: {
              name: call.name,
              response: { error: error.message },
            },
          });
        }
      }

      // Send function responses back to the model
      result = await chat.sendMessage(functionResponses);
      response = result.response;
    }

    const responseText = response.text();
    console.log("AI: " + responseText + "\n");

    // Add AI response to history
    chatHistory.push({
      role: "model",
      parts: [{ text: responseText }],
    });

    await chatloop();
  } catch (error) {
    console.error("Error in chatloop:", error.message);
    console.error(error);
    rl.close();
  }
}

chatloop();