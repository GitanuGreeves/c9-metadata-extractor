# C9 Metadata Extractor

A Node.js toolkit for extracting call records from the Symphony Communications Cloud9 Markets Voice SaaS platform via RESTful API and converting the data to CSV format for analysis.

## Overview

This project consists of two scripts that work together to retrieve and process call metadata:

1. **c9CallDataMetadataV9.js** - Fetches call records from the Cloud9 API with automatic pagination handling
2. **json2CsvMetadata.js** - Converts the JSON call records into CSV format for spreadsheet analysis

The extraction script sends authenticated requests to the Cloud9 Call Data API, automatically handling paginated responses by detecting pagination tokens and continuing to fetch data until all records are retrieved. All call records are consolidated into a single JSON file with a timestamped filename.

## Prerequisites

- **Node.js** (v14 or higher recommended)
- **Cloud9 Markets Voice SaaS subscription** with API access
- **Valid API credentials** (API Key and Secret Key)
- **Whitelisted IP addresses** - Your public IP must be whitelisted in the Cloud9 platform

## Installation

1. Clone or download this repository:
```bash
git clone <repository-url>
cd c9-metadata-extractor
```

2. Install dependencies:
```bash
npm install
```

3. Configure your API credentials:
   - Copy `.env.example` to `.env`
   - Add your Cloud9 API credentials:
```bash
cp .env.example .env
```

4. Edit `.env` and add your credentials:
```
SECRET_KEY=your_secret_key_here
API_KEY=your_api_key_here
```

**Important:** Never commit your `.env` file to version control. It's already included in `.gitignore`.

## Usage

### Step 1: Extract Call Records

Configure your query parameters in `c9CallDataMetadataV9.js` by editing the `baseRequestBody` object (around line 35):

```javascript
const baseRequestBody = {
  "beginDate": "2025-09-10 06:00:00",
  "endDate": "2025-09-12 23:59:59",
  "region": "DE",
  "pageSize": "100"
};
```

**Available parameters:**
- `beginDate` - Start date/time for call records (format: `YYYY-MM-DD HH:mm:ss`)
- `endDate` - End date/time for call records (format: `YYYY-MM-DD HH:mm:ss`)
- `region` - Geographic region code (e.g., "DE", "US", "UK")
- `pageSize` - Number of records per API response (max: 100)

Run the extraction script:
```bash
node c9CallDataMetadataV9.js
```

The script will:
- Generate a timestamped output file (e.g., `cd_20250906_143022.json`)
- Automatically handle pagination and fetch all available records
- Display progress information for each page
- Save all call records in a single consolidated JSON file

### Step 2: Convert to CSV

Convert the JSON output to CSV format:

```bash
node json2CsvMetadata.js <input.json> [output.csv] [options]
```

**Basic examples:**
```bash
# Use default output filename (same as input with .csv extension)
node json2CsvMetadata.js cd_20250906_143022.json

# Specify custom output filename
node json2CsvMetadata.js cd_20250906_143022.json call_records.csv
```

**Conversion options:**

- **`--compact-arrays` or `-c`** - Combine array values into comma-separated cells instead of separate columns
```bash
node json2CsvMetadata.js cd_20250906_143022.json -c
```

- **`--compact-arrays-reordered` or `-cr`** - Same as compact arrays but places priority columns first
```bash
node json2CsvMetadata.js cd_20250906_143022.json -cr
```

- **`--format-dates` or `-d`** - Format ISO dates as MM/DD/YYYY HH:MM:SS for better spreadsheet compatibility
```bash
node json2CsvMetadata.js cd_20250906_143022.json -d
```

- **Combined options:**
```bash
node json2CsvMetadata.js cd_20250906_143022.json output.csv -cr -d
```

**Priority columns** (when using `-cr`):
- `nearEnd.nearEndUserName`
- `nearEnd.nearEndGroupName`
- `buttonName`
- `startTime`
- `stopTime`
- `duration`
- `startAction`
- `stopReason`
- `receivedSpeechDur`
- `transmittedSpeechDur`
- User participation fields (active/passive users)

## Project Structure

```
c9-metadata-extractor/
├── c9CallDataMetadataV9.js    # API extraction script
├── json2CsvMetadata.js         # JSON to CSV converter
├── package.json                # Project dependencies
├── package-lock.json           # Dependency lock file
├── .env                        # API credentials (not tracked)
├── .env.example                # Template for credentials
├── .gitignore                  # Git ignore rules
└── README.md                   # This file
```

## Dependencies

- **axios** (^1.12.2) - HTTP client for API requests
- **crypto-js** (^4.2.0) - HMAC SHA-512 authentication
- **dotenv** (^17.2.2) - Environment variable management
- **moment** (^2.30.1) - Date/time formatting
- **uuid** (^13.0.0) - Unique identifier generation

## Authentication

The API uses HMAC SHA-512 authentication. The script automatically generates the required authentication digest for each request using:
- Your API Key and Secret Key from `.env`
- Request timestamp (UTC)
- Unique nonce (UUID v4)
- Request body content

You don't need to manually handle authentication - just ensure your credentials are correctly configured in the `.env` file.

## Output Format

### JSON Output
The extraction script creates a JSON file with the following structure:
```json
{
  "callRecords": [
    {
      "buttonName": "...",
      "startTime": "...",
      "duration": ...,
      "nearEnd": { ... },
      "farEnd": { ... }
      // ... additional fields
    }
    // ... more records
  ]
}
```

### CSV Output
The CSV converter flattens nested JSON objects using dot notation:
- Normal mode: `nearEnd.nearEndActiveUsers.0.nearEndUserName`, `nearEnd.nearEndActiveUsers.1.nearEndUserName`
- Compact mode: `nearEnd.nearEndActiveUsers.nearEndUserName` (comma-separated values)

## Troubleshooting

**Authentication errors:**
- Verify your API Key and Secret Key in `.env`
- Ensure your IP address is whitelisted in the Cloud9 platform
- Check that credentials don't have extra whitespace

**No data returned:**
- Verify your date range parameters
- Check the region code matches your account
- Ensure your API subscription has access to the Call Data API

**Pagination issues:**
- The script automatically handles pagination - no manual intervention needed
- If interrupted, simply run the script again (it will create a new timestamped file)

**CSV conversion errors:**
- Ensure the input JSON file exists and is valid
- Check that you have write permissions in the output directory

## API Rate Limits

Be mindful of potential API rate limits. The script processes pages sequentially to avoid overwhelming the API. If you encounter rate limiting issues, consider:
- Reducing the `pageSize` parameter
- Breaking large date ranges into smaller chunks
- Adding delays between requests if needed

## Security Notes

- **Never commit your `.env` file** - It contains sensitive credentials
- **Keep your API keys secure** - Don't share them or expose them in logs
- **Rotate credentials regularly** - Follow your organization's security policies
- The `.gitignore` file is configured to exclude `.env` automatically

## License

ISC

## Support

For API-related issues or questions about the Cloud9 platform, contact Symphony Communications support.

For script issues, refer to the inline code comments or check the error messages output by the scripts.
