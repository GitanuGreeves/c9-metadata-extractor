#!/usr/bin/env node
//Make calls to C9 Call Data API metadata endpoint.  
//Replace ApiKey and ApiSecretKey constants with your working values.  
//Adjust query  parameters in "Base request  body".
//If API response is paginated, script will automatically run again until the pagination token is no longer included in API response.
//JSON body of API responses are appended to a file.

import { v4 as uuidv4 } from 'uuid';
import moment from 'moment';
import axios from 'axios';
import CryptoJS from 'crypto-js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
dotenv.config();

// API credentials
const apiKey = process.env.SECRET_KEY;
const secretKey = process.env.API_KEY;

// Request configuration
const protocol = 'https';
const requestURI = 'calldataapi.xhoot.com:443';
const path_url = '/v2/calls/metadata';
const requestMethod = 'POST';
const contentType = 'application/json';
const DELIM = '\n';

// Generate a single filename at the start
const timestamp = moment().format('YYYYMMDD_HHmmss');
const fileName = `cd_${timestamp}.json`;

// Base request body
const baseRequestBody = {
  "beginDate": "2025-09-10 06:00:00",
  "endDate": "2025-09-12 23:59:59",
  "region": "DE",
  "pageSize": "100"
};

/**
 * Generates the authentication digest for the API request
 * 
 * @param {string} requestTimeStamp - UTC timestamp for the request
 * @param {string} nonce - Unique identifier for the request
 * @param {Object} requestBody - Request payload
 * @returns {string} - The generated authentication digest
 */
function generateDigest(requestTimeStamp, nonce, requestBody) {
  try {
    // encode to HMAC SHA 512
    let hmac = CryptoJS.algo.HMAC.create(CryptoJS.algo.SHA512, secretKey);
    hmac.update(requestMethod);
    hmac.update(DELIM);
    hmac.update(protocol);
    hmac.update(DELIM);
    hmac.update(requestURI);
    hmac.update(DELIM);
    hmac.update(path_url);
    hmac.update(DELIM);
    hmac.update(contentType);
    hmac.update(DELIM);
    hmac.update(apiKey);
    hmac.update(DELIM);
    hmac.update(nonce);
    hmac.update(DELIM);
    hmac.update(requestTimeStamp);
    hmac.update(DELIM);
    
    const bodyJson = JSON.stringify(requestBody);
    hmac.update(bodyJson);
    hmac.update(DELIM);
    
    let signatureBytes = hmac.finalize();
    hmac.reset();
    signatureBytes = CryptoJS.enc.Base64.stringify(signatureBytes);
    
    return "HmacSHA512 " + apiKey + ":" + nonce + ":" + signatureBytes;
  } catch (error) {
    console.error("Error generating digest:", error);
    throw new Error(`Failed to generate authentication digest: ${error.message}`);
  }
}

/**
 * Makes API request with pagination token
 * 
 * @param {string} nextPageToken - Token for pagination
 * @returns {Promise<Object>} - The API response data
 */
async function fetchPostC9CallData(nextPageToken) {
  // Create request body with current nextPageToken
  const requestBody = {
    ...baseRequestBody,
    nextPageToken: nextPageToken
  };
  
  const requestTimeStamp = new Date().toUTCString();
  const nonce = uuidv4();
  const digest = generateDigest(requestTimeStamp, nonce, requestBody);
  
  console.log("Digest generated for authentication");
  
  try {
    console.log("Sending API request...");
    const response = await axios.post(
      `${protocol}://${requestURI}${path_url}`,
      requestBody,
      {
        headers: {
          'Authorization': digest,
          'Content-Type': contentType,
          'Date': requestTimeStamp
        }
      }
    );
    
    console.log(`API request successful with status: ${response.status}`);
    return response.data;
  } catch (error) {
    console.error("API request failed:");
    if (error.response) {
      console.error(`Status: ${error.response.status}`);
      console.error("Response headers:", error.response.headers);
      console.error("Response data:", error.response.data);
    } else if (error.request) {
      console.error("No response received:", error.request);
    } else {
      console.error("Error setting up request:", error.message);
    }
    throw new Error(`API request failed: ${error.message}`);
  }
}

/**
 * Initialize the JSON file with an empty callRecords array
 * 
 * @param {string} fileName - Name of file to create
 * @returns {Promise<void>}
 */
async function initializeFile(fileName) {
  try {
    // Create a file with an empty callRecords array
    const initialStructure = {
      callRecords: []
    };
    
    await fs.writeFile(fileName, JSON.stringify(initialStructure, null, 2));
    console.log(`JSON file initialized at ${fileName}`);
  } catch (error) {
    console.error(`Error initializing file ${fileName}:`, error);
    throw new Error(`Failed to initialize file: ${error.message}`);
  }
}

/**
 * Update the JSON file by adding new callRecords to the existing array
 * 
 * @param {Array} newCallRecords - New call records to add to the file
 * @param {string} fileName - Name of file to update
 * @returns {Promise<void>}
 */
async function updateCallRecords(newCallRecords, fileName) {
  try {
    // Read the current file content
    const fileContent = await fs.readFile(fileName, 'utf8');
    
    // Parse the current JSON data
    const jsonData = JSON.parse(fileContent);
    
    // Add the new call records to the existing array
    jsonData.callRecords = [...jsonData.callRecords, ...newCallRecords];
    
    // Write the updated data back to the file
    await fs.writeFile(fileName, JSON.stringify(jsonData, null, 2));
    
    console.log(`Added ${newCallRecords.length} call records to ${fileName}`);
  } catch (error) {
    console.error(`Error updating call records in ${fileName}:`, error);
    throw new Error(`Failed to update call records: ${error.message}`);
  }
}

/**
 * Extract only callRecords from API response
 * 
 * @param {Object} apiResponse - The full API response
 * @returns {Array} - Array of call records
 */
function extractCallRecords(apiResponse) {
  // Extract only the callRecords array
  if (apiResponse.callRecords && Array.isArray(apiResponse.callRecords)) {
    return apiResponse.callRecords;
  }
  
  // Return empty array if callRecords is not found or not an array
  console.warn('No callRecords found in API response or not in expected format');
  return [];
}

/**
 * Process a single page of API data
 * 
 * @param {string} token - Current pagination token
 * @param {number} pageNumber - Current page number
 * @returns {Promise<string>} - Next page token for pagination
 */
async function processPage(token, pageNumber) {
  try {
    console.log(`Processing page ${pageNumber} with token: "${token || 'none'}"`);
    
    // Fetch data from API
    const apiResponseData = await fetchPostC9CallData(token);
    
    // Extract only the callRecords from the response
    const callRecords = extractCallRecords(apiResponseData);
    
    // Update the file with the new call records
    await updateCallRecords(callRecords, fileName);
    
    // Log information about records
    if (callRecords.length > 0) {
      console.log(`Retrieved ${callRecords.length} call records from API`);
    } else {
      console.log('No call records in this response');
    }
    
    // Return the next page token for pagination
    return apiResponseData.nextPageToken || "";
  } catch (error) {
    console.error("Error in processing page:", error.message);
    throw error;
  }
}

/**
 * Main function to execute the API request and pagination
 */
async function main() {
  try {
    console.log(`Starting API request process at ${moment().format('YYYY-MM-DD HH:mm:ss')}`);
    console.log(`All call records will be saved to: ${fileName}`);
    
    // Initialize the file with an empty callRecords array
    await initializeFile(fileName);
    
    let nextPageToken = "";
    let pageCount = 0;
    let totalRecords = 0;
    
    do {
      pageCount++;
      console.log(`\n--- Processing page ${pageCount} ---`);
      
      // Process current page and get the next token
      nextPageToken = await processPage(nextPageToken, pageCount);
      
      // Read the current file to get the updated total
      const fileContent = await fs.readFile(fileName, 'utf8');
      const jsonData = JSON.parse(fileContent);
      totalRecords = jsonData.callRecords.length;
      
      if (nextPageToken) {
        console.log(`Next page token received: ${nextPageToken}`);
        console.log("Will continue to next page...");
      } else {
        console.log("No next page token received. Pagination complete.");
      }
      
    } while (nextPageToken !== "");
    
    console.log(`\nAll data retrieval complete. Processed ${pageCount} pages.`);
    console.log(`Total call records collected: ${totalRecords}`);
    console.log(`All call records have been saved to: ${fileName}`);
    
  } catch (error) {
    console.error("Error in main process:", error.message);
    process.exit(1);
  }
}

// Execute the main function
main().catch(error => {
  console.error("Script execution failed:", error);
  process.exit(1);
});
