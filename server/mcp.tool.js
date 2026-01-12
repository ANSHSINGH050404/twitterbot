import { config } from "dotenv";
import { TwitterApi } from "twitter-api-v2";

// Load environment variables
config();

// Initialize Twitter client with credentials from .env
const twitterClient = new TwitterApi({
  appKey: process.env.TWITTER_API_KEY,
  appSecret: process.env.TWITTER_API_SECRET,
  accessToken: process.env.TWITTER_ACCESS_TOKEN,
  accessSecret: process.env.TWITTER_ACCESS_SECRET,
});

// Get read-write client
const rwClient = twitterClient.readWrite;

/**
 * Post a tweet to Twitter
 * @param {string} text - The text content of the tweet (max 280 characters)
 * @returns {Promise<object>} - The created tweet object
 */
async function postTweet(text) {
  try {
    if (!text || text.trim().length === 0) {
      throw new Error("Tweet text cannot be empty");
    }

    if (text.length > 280) {
      throw new Error("Tweet text exceeds 280 characters");
    }

    const tweet = await rwClient.v2.tweet(text);
    
    console.log("Tweet posted successfully!");
    console.log("Tweet ID:", tweet.data.id);
    console.log("Tweet text:", tweet.data.text);
    
    return tweet.data;
  } catch (error) {
    console.error("Error posting tweet:", error.message);
    throw error;
  }
}

/**
 * Post a tweet with media (image)
 * @param {string} text - The text content of the tweet
 * @param {string} mediaPath - Path to the image file
 * @returns {Promise<object>} - The created tweet object
 */
async function postTweetWithMedia(text, mediaPath) {
  try {
    // Upload the media
    const mediaId = await rwClient.v1.uploadMedia(mediaPath);
    
    // Post tweet with the uploaded media
    const tweet = await rwClient.v2.tweet({
      text: text,
      media: { media_ids: [mediaId] }
    });
    
    console.log("Tweet with media posted successfully!");
    console.log("Tweet ID:", tweet.data.id);
    
    return tweet.data;
  } catch (error) {
    console.error("Error posting tweet with media:", error.message);
    throw error;
  }
}

/**
 * Post a threaded tweet
 * @param {string[]} tweets - Array of tweet texts
 * @returns {Promise<object[]>} - Array of created tweet objects
 */
async function postThread(tweets) {
  try {
    if (!tweets || tweets.length === 0) {
      throw new Error("Thread must contain at least one tweet");
    }

    const tweetObjects = [];
    let previousTweetId = null;

    for (const text of tweets) {
      const tweetParams = previousTweetId 
        ? { text, reply: { in_reply_to_tweet_id: previousTweetId } }
        : { text };

      const tweet = await rwClient.v2.tweet(tweetParams);
      tweetObjects.push(tweet.data);
      previousTweetId = tweet.data.id;
      
      console.log(`Posted tweet ${tweetObjects.length}/${tweets.length}`);
    }

    console.log("Thread posted successfully!");
    return tweetObjects;
  } catch (error) {
    console.error("Error posting thread:", error.message);
    throw error;
  }
}

/**
 * Reply to a tweet
 * @param {string} tweetId - ID of the tweet to reply to
 * @param {string} text - Reply text
 * @returns {Promise<object>} - The created reply tweet object
 */
async function replyToTweet(tweetId, text) {
  try {
    const tweet = await rwClient.v2.tweet({
      text: text,
      reply: { in_reply_to_tweet_id: tweetId }
    });
    
    console.log("Reply posted successfully!");
    return tweet.data;
  } catch (error) {
    console.error("Error replying to tweet:", error.message);
    throw error;
  }
}

/**
 * Delete a tweet
 * @param {string} tweetId - ID of the tweet to delete
 * @returns {Promise<boolean>} - Success status
 */
async function deleteTweet(tweetId) {
  try {
    await rwClient.v2.deleteTweet(tweetId);
    console.log("Tweet deleted successfully!");
    return true;
  } catch (error) {
    console.error("Error deleting tweet:", error.message);
    throw error;
  }
}

// Export functions
export {
  twitterClient,
  rwClient,
  postTweet,
  postTweetWithMedia,
  postThread,
  replyToTweet,
  deleteTweet
};

// Example usage (uncomment to test)
/*
async function main() {
  try {
    // Simple tweet
    await postTweet("Hello from Node.js! 🚀");
    
    // Tweet with media
    // await postTweetWithMedia("Check out this image!", "./image.jpg");
    
    // Thread
    // await postThread([
    //   "This is the first tweet in a thread 🧵",
    //   "This is the second tweet, building on the first",
    //   "And this is the conclusion!"
    // ]);
    
  } catch (error) {
    console.error("Failed:", error);
  }
}

main();
*/