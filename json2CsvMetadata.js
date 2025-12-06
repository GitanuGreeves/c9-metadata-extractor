//Provide name of JSON file to be converted as a command line an argument 
//As an option, stipulate an output filename
//By default, nested objects will be expanded into indivdual columns with . notification headers
//Pass the -c or --compact-array argument to collapse nested objects into a single csv column 

// convert.js
const fs = require('fs');
const path = require('path');

// Parse command line arguments
const args = process.argv.slice(2);
const useCompactArrays = args.includes('--compact-arrays') || args.includes('-c');
const useCompactArraysReordered = args.includes('--compact-arrays-reordered') || args.includes('-cr');
const formatDates = args.includes('--format-dates') || args.includes('-d');

// If compact-arrays-reordered is used, also enable compact arrays
if (useCompactArraysReordered) {
    // This will override the regular compact arrays mode
}

// Filter out option flags to get positional arguments
const positionalArgs = args.filter(arg => !arg.startsWith('-'));

if (args.includes('--help') || args.includes('-h') || positionalArgs.length === 0) {
    console.log('Usage: node convertJsonToCsvV4.js <input.json> [output.csv] [options]');
    console.log('');
    console.log('Arguments:');
    console.log('  input.json                      Input JSON file to convert');
    console.log('  output.csv                      Output CSV file (optional, defaults to input filename with .csv extension)');
    console.log('');
    console.log('Options:');
    console.log('  --compact-arrays, -c            Combine array values into single comma-separated cells');
    console.log('                                  instead of creating separate numbered columns');
    console.log('  --compact-arrays-reordered, -cr Same as --compact-arrays but with priority columns first');
    console.log('  --format-dates, -d              Format ISO dates for better spreadsheet compatibility');
    console.log('  --help, -h                      Show this help message');
    console.log('');
    console.log('Priority columns (when using --compact-arrays-reordered):');
    console.log('  nearEnd.nearEndUserName, nearEnd.nearEndGroupName, buttonName,');
    console.log('  startTime, stopTime, duration, startAction, stopReason,');
    console.log('  receivedSpeechDur, transmittedSpeechDur, nearEnd.nearEndActiveUsers,');
    console.log('  nearEnd.nearEndPassiveUsers, farEnd.farEndActiveUsers, farEnd.farEndPassiveUsers');
    console.log('');
    console.log('Examples:');
    console.log('  node convertJsonToCsvV4.js data.json');
    console.log('  node convertJsonToCsvV4.js data.json output.csv');
    console.log('  node convertJsonToCsvV4.js data.json --compact-arrays');
    console.log('  node convertJsonToCsvV4.js data.json result.csv -c');
    console.log('  node convertJsonToCsvV4.js data.json --compact-arrays-reordered');
    console.log('  node convertJsonToCsvV4.js data.json result.csv -cr');
    console.log('  node convertJsonToCsvV4.js data.json --format-dates');
    console.log('  node convertJsonToCsvV4.js data.json -cr -d');
    process.exit(positionalArgs.length === 0 ? 1 : 0);
}

// Set input and output filenames from command line arguments
const jsonFilename = positionalArgs[0];
let csvFilename;

if (positionalArgs.length >= 2) {
    // Output filename was provided
    csvFilename = positionalArgs[1];
} else {
    // Generate output filename from input filename
    const parsedPath = path.parse(jsonFilename);
    csvFilename = path.join(parsedPath.dir, parsedPath.name + '.csv');
}

console.log(`Input file: ${jsonFilename}`);
console.log(`Output file: ${csvFilename}`);
if (useCompactArraysReordered) {
    console.log('Mode: Compact arrays with priority columns first');
} else if (useCompactArrays) {
    console.log('Mode: Compact arrays (comma-separated values)');
} else {
    console.log('Mode: Normal (separate numbered columns)');
}
if (formatDates) {
    console.log('Date formatting: Enabled for spreadsheet compatibility');
}

// Priority columns that should come first when using compact-arrays-reordered
const priorityColumns = [
    'nearEnd.nearEndUserName',
    'nearEnd.nearEndGroupName',
    'buttonName',
    'startTime',
    'stopTime',
    'duration',
    'startAction',
    'stopReason',
    'receivedSpeechDur',
    'transmittedSpeechDur',
    'nearEnd.nearEndActiveUsers.nearEndUserName',
    'nearEnd.nearEndPassiveUsers.nearEndUserName',
    'farEnd.farEndActiveUsers.farEndUserName',
    'farEnd.farEndPassiveUsers.farEndUserName'
];

// Function to format ISO dates for spreadsheet compatibility
function formatDateForSpreadsheet(value) {
    if (!formatDates || typeof value !== 'string') {
        return value;
    }
    
    // Check if the value looks like an ISO 8601 date
    const isoDateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?([+-]\d{2}:\d{2}|Z)?$/;
    
    if (isoDateRegex.test(value)) {
        try {
            const date = new Date(value);
            if (!isNaN(date.getTime())) {
                // Format as MM/DD/YYYY HH:MM:SS (Excel/Google Sheets friendly)
                const month = String(date.getMonth() + 1).padStart(2, '0');
                const day = String(date.getDate()).padStart(2, '0');
                const year = date.getFullYear();
                const hours = String(date.getHours()).padStart(2, '0');
                const minutes = String(date.getMinutes()).padStart(2, '0');
                const seconds = String(date.getSeconds()).padStart(2, '0');
                
                return `${month}/${day}/${year} ${hours}:${minutes}:${seconds}`;
            }
        } catch (e) {
            // If parsing fails, return original value
            return value;
        }
    }
    
    return value;
}

// Function to flatten nested objects
function flattenObject(obj, prefix = '') {
    let flattened = {};
    
    for (let key in obj) {
        if (obj.hasOwnProperty(key)) {
            let newKey = prefix ? `${prefix}.${key}` : key;
            
            if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
                // Recursively flatten nested objects
                Object.assign(flattened, flattenObject(obj[key], newKey));
            } else if (Array.isArray(obj[key])) {
                // Handle arrays
                if (obj[key].length > 0 && typeof obj[key][0] === 'object') {
                    if (useCompactArrays || useCompactArraysReordered) {
                        // Compact mode: extract values from objects and combine them
                        const extractedValues = extractValuesFromObjectArray(obj[key]);
                        Object.keys(extractedValues).forEach(valueKey => {
                            flattened[`${newKey}.${valueKey}`] = extractedValues[valueKey].join(',');
                        });
                    } else {
                        // Normal mode: flatten each object with index
                        obj[key].forEach((item, index) => {
                            Object.assign(flattened, flattenObject(item, `${newKey}.${index}`));
                        });
                    }
                } else {
                    // Array of primitives - convert to string
                    flattened[newKey] = JSON.stringify(obj[key]);
                }
            } else {
                // Regular value - apply date formatting if enabled
                flattened[newKey] = formatDateForSpreadsheet(obj[key]);
            }
        }
    }
    
    return flattened;
}

// Function to extract values from array of objects for compact mode
function extractValuesFromObjectArray(array) {
    const result = {};
    
    array.forEach(obj => {
        Object.keys(obj).forEach(key => {
            if (!result[key]) {
                result[key] = [];
            }
            result[key].push(obj[key]);
        });
    });
    
    return result;
}

// Function to reorder keys based on priority (only for compact-arrays-reordered mode)
function reorderKeys(keys) {
    if (!useCompactArraysReordered) {
        return keys.sort();
    }
    
    const keySet = new Set(keys);
    const orderedKeys = [];
    
    // Add priority columns first (only if they exist in the data)
    priorityColumns.forEach(priorityKey => {
        if (keySet.has(priorityKey)) {
            orderedKeys.push(priorityKey);
            keySet.delete(priorityKey);
        }
    });
    
    // Add remaining keys in alphabetical order
    const remainingKeys = Array.from(keySet).sort();
    orderedKeys.push(...remainingKeys);
    
    return orderedKeys;
}

// Function to convert array of objects to CSV with preserved keys
function arrayToCSV(data) {
    if (!data || data.length === 0) {
        return '';
    }
    
    // Get all unique keys from all objects
    const allKeys = new Set();
    data.forEach(obj => {
        Object.keys(obj).forEach(key => allKeys.add(key));
    });
    
    // Reorder keys based on priority (if enabled) or sort alphabetically
    const sortedKeys = reorderKeys(Array.from(allKeys));
    
    // Helper function to escape CSV values
    function escapeCSVValue(value) {
        if (value === null || value === undefined) {
            return '';
        }
        
        const stringValue = String(value);
        
        // Check if this is a formatted date (MM/DD/YYYY HH:MM:SS format)
        const formattedDateRegex = /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/;
        
        // Don't quote formatted dates - let spreadsheets recognize them as dates
        if (formatDates && formattedDateRegex.test(stringValue)) {
            return stringValue;
        }
        
        // If value contains comma, newline, or quote, wrap in quotes and escape quotes
        if (stringValue.includes(',') || stringValue.includes('\n') || stringValue.includes('"')) {
            return '"' + stringValue.replace(/"/g, '""') + '"';
        }
        
        return stringValue;
    }
    
    // Create header row
    const headerRow = sortedKeys.join(',');
    
    // Create data rows
    const dataRows = data.map(obj => {
        return sortedKeys.map(key => escapeCSVValue(obj[key])).join(',');
    });
    
    return [headerRow, ...dataRows].join('\n');
}

// Read JSON data from file
fs.readFile(jsonFilename, 'utf-8', (err, fileContent) => {
    if (err) {
        console.error(err);
        return;
    }

    try {
        // Parse JSON data
        let jsonData = JSON.parse(fileContent);
        
        // Handle the specific structure where data is in callRecords array
        let callRecords;
        if (jsonData.callRecords && Array.isArray(jsonData.callRecords)) {
            callRecords = jsonData.callRecords;
        } else if (Array.isArray(jsonData)) {
            callRecords = jsonData;
        } else {
            // Single object case
            callRecords = [jsonData];
        }
        
        // Flatten each call record
        const flattenedRecords = callRecords.map(record => flattenObject(record));
        
        // Convert flattened JSON to CSV
        const csvData = arrayToCSV(flattenedRecords);

        // Write CSV data to file
        fs.writeFile(csvFilename, csvData, 'utf-8', (err) => {
            if (err) {
                console.error(err);
                return;
            }
            console.log('Conversion successful. CSV file created with flattened nested data.');
            if (useCompactArraysReordered) {
                console.log('Priority columns have been placed first in the output.');
            }
        });
    } catch (parseErr) {
        console.error('Error parsing JSON:', parseErr);
    }
});
