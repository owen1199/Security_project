const express = require('express');
const path = require('path');
const bcrypt = require('bcrypt'); // Require bcrypt for password hashing
const fs = require('fs'); // Require the file system module
const app = express();
const PORT = 3000;
const saltRounds = 10; // Cost factor for bcrypt hashing

// --- File Path for User Data ---
const usersFilePath = path.join(__dirname, 'users.json'); // Path to the JSON file

// --- User Data Loading/Saving Functions ---
let users = {}; // In-memory store for user data

/**
 * Loads user data from the users.json file into the 'users' object.
 * Creates the file with an empty object if it doesn't exist.
 * Handles potential JSON parsing errors.
 */
function loadUsers() {
    try {
        if (fs.existsSync(usersFilePath)) {
            const usersData = fs.readFileSync(usersFilePath, 'utf8');
            // Prevent parsing empty file which causes error
            if (usersData.trim() === '') {
                 console.log('users.json is empty. Initializing with empty user data.');
                 users = {};
            } else {
                // Parse existing data
                users = JSON.parse(usersData);
                console.log('User data loaded successfully from users.json');
            }
        } else {
             // File doesn't exist, create it with an empty object
             console.log('users.json not found. Creating file and starting with empty user data.');
             users = {};
             fs.writeFileSync(usersFilePath, JSON.stringify({}, null, 2), 'utf8'); // Create empty JSON file
        }
    } catch (error) {
        // Handle errors during file read or JSON parsing
        console.error('Error reading or parsing users.json:', error);
        users = {}; // Reset to empty object on error to prevent using potentially corrupt data
        console.error("CRITICAL: Could not load user data. Using empty data set. Registration/Login may fail.");
    }
}

/**
 * Saves the current state of the 'users' object (in memory)
 * back to the users.json file, overwriting the previous content.
 */
function saveUsers() {
    try {
        // Convert the 'users' object to a formatted JSON string (2 spaces indentation)
        const usersJson = JSON.stringify(users, null, 2);
        // Write the JSON string to the file synchronously
        fs.writeFileSync(usersFilePath, usersJson, 'utf8');
        console.log('User data saved successfully to users.json');
    } catch (error) {
        // Log critical errors during file writing
        console.error('CRITICAL: Error writing users data to users.json:', error);
    }
}

// Load users when the application starts
loadUsers();


// --- Middleware Setup ---
// ********************************************************************
// *** THIS LINE MUST POINT TO THE 'public' FOLDER ***
// *** Ensure 'public' folder exists and contains register.js & script.js ***
app.use('/public', express.static(path.join(__dirname, 'public')));
// ********************************************************************
app.use(express.json()); // Parse incoming JSON requests
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded data


// --- Keystroke Analysis & Template Creation Functions ---

/**
 * Extracts down-down latency features (time between consecutive key presses)
 * from a single array of keystroke events.
 * Filters out very short or very long intervals.
 * @param {Array<Object>} keystrokes - Array of keystroke event objects ({key, code, type, timestamp}).
 * @returns {Array<number>} - Array of valid down-down latency intervals in milliseconds.
 */
function extractFeatures(keystrokes) {
    const features = []; // Array to hold calculated intervals
    let lastDownTime = null; // Timestamp of the previous keydown event
    const minIntervalThreshold = 10; // ms - ignore intervals faster than this (potential noise)
    const maxIntervalThreshold = 1500; // ms - ignore intervals slower than this (likely pauses)

    if (!keystrokes) return features; // Return empty if no input

    // Iterate through each recorded keystroke event
    for (const stroke of keystrokes) {
        // Only consider keydown events for down-down latency
        if (stroke.type === 'keydown') {
            // If this is not the first keydown event
            if (lastDownTime !== null) {
                // Calculate time difference from the previous keydown
                const interval = stroke.timestamp - lastDownTime;
                // Check if the interval is within our acceptable range
                if (interval > minIntervalThreshold && interval < maxIntervalThreshold) {
                   features.push(interval); // Add the valid interval to our features list
                }
            }
            // Update the last keydown time for the next iteration
            lastDownTime = stroke.timestamp;
        }
    }
    return features; // Return the list of calculated intervals
}

/**
 * Creates a basic keystroke template based on combined features from multiple typing attempts.
 * Calculates average down-down latency and defines a min/max range around it.
 * This is a simplified approach for demonstration.
 * @param {Array<number>} allFeatures - Combined array of down-down intervals from all registration attempts.
 * @returns {Object | null} - The template object ({ avgDownDownLatency: { min, max } }) or null if insufficient data.
 */
function createKeystrokeTemplate(allFeatures) {
    const minFeatureCount = 15; // Minimum total number of valid intervals needed across all attempts
    if (!allFeatures || allFeatures.length < minFeatureCount) {
        console.warn(`Not enough feature data (${allFeatures?.length || 0}, need ${minFeatureCount}) to create a reliable template.`);
        return null; // Cannot create template with insufficient data
    }

    // Calculate the average latency
    const sum = allFeatures.reduce((acc, val) => acc + val, 0);
    const average = sum / allFeatures.length;

    // Define the acceptable range based on the average
    // This is a simple fixed margin; could use standard deviation in a more robust system.
    const rangeMargin = 100; // Example: Allow +/- 100ms from the average (Tune this value as needed)
    const minLatency = Math.max(10, average - rangeMargin); // Ensure min is at least slightly above zero
    const maxLatency = average + rangeMargin;

    console.log(`Template Creation: Average Latency=${average.toFixed(2)}ms, Range=[${minLatency.toFixed(2)}, ${maxLatency.toFixed(2)}]`);

    // Return the template object containing the calculated range
    return {
        avgDownDownLatency: {
            min: parseFloat(minLatency.toFixed(2)), // Store as number
            max: parseFloat(maxLatency.toFixed(2))
        }
    };
}

/**
 * Analyzes login keystrokes against a user's stored template using the basic check method.
 * @param {Array<Object>} keystrokes - Keystroke data from the login attempt.
 * @param {Object} template - The user's stored template containing min/max latency.
 * @returns {boolean} - True if the average latency falls within the template's range.
 */
function analyzeKeystrokes(keystrokes, template) {
    console.log("Analyzing keystrokes against template (Basic Check Logic)...");
    // Validate the template structure
    if (!template || !template.avgDownDownLatency || template.avgDownDownLatency.min === undefined || template.avgDownDownLatency.max === undefined) {
        console.warn("Keystroke template missing or invalid for user. Keystroke check failed.");
        return false;
    }
    // Ensure enough keystroke events were captured during login
    const minKeystrokeEvents = 10;
    if (!keystrokes || keystrokes.length < minKeystrokeEvents) {
         console.warn(`Not enough keystroke data captured for login (${keystrokes ? keystrokes.length : 0} events). Analysis skipped/failed.`);
         return false;
    }

    // Extract features (down-down intervals) from the login attempt
    const features = extractFeatures(keystrokes);
    if (features.length === 0) {
        console.warn("No valid timing features extracted from login attempt keystrokes.");
        return false; // Cannot compare if no valid intervals were found
    }

    // Calculate the average latency for this specific login attempt
    const sum = features.reduce((acc, val) => acc + val, 0);
    const avgDownDown = sum / features.length;
    console.log(`Login Attempt Avg Down-Down Latency: ${avgDownDown.toFixed(2)}ms (based on ${features.length} intervals)`);

    // Compare the attempt's average latency against the stored template range
    const minLatency = template.avgDownDownLatency.min;
    const maxLatency = template.avgDownDownLatency.max;
    const isMatch = avgDownDown >= minLatency && avgDownDown <= maxLatency;

    console.log(`Keystroke Check: Is ${avgDownDown.toFixed(2)} between ${minLatency}ms and ${maxLatency}ms? -> ${isMatch}`);
    return isMatch; // Return true if within range, false otherwise
}

// --- HTTP Route Handlers ---

// GET route for the Login page - Serves the main HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'views','prototype.html'));
});

// GET route for the Registration page - Serves the registration HTML file
app.get('/register', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'register.html'));
});

// POST route to handle Login attempts
app.post('/login', async (req, res) => {
    const { username, password, keystrokes } = req.body; // Extract data from request

    // Basic validation
    if (!username || !password) {
        return res.status(400).json({ success: false, message: 'Username and password are required.' });
    }
    console.log(`Login attempt for user: ${username}`);
    loadUsers(); // Reload users from file to get latest data
    const user = users[username]; // Find user in the loaded data

    // Check if user exists
    if (!user) {
        console.log("Login failed: User not found.");
        return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }
    // Sanity check for password hash existence and format
    if (!user.passwordHash || !user.passwordHash.startsWith('$2b$')) {
         console.error(`FATAL SERVER CONFIG ERROR: Password hash missing/invalid for user '${username}'! Check users.json.`);
         return res.status(500).json({ success: false, message: 'Server configuration error.' });
    }

    try {
        // 1. Verify Password using bcrypt
        const isPasswordCorrect = await bcrypt.compare(password, user.passwordHash);
        if (!isPasswordCorrect) {
            console.log("Login failed: Incorrect password.");
            return res.status(401).json({ success: false, message: 'Invalid username or password' });
        }

        // 2. Verify Keystroke Pattern (if password is correct)
        console.log("Password correct. Proceeding to keystroke analysis.");
        const isKeystrokePatternCorrect = analyzeKeystrokes(keystrokes, user.keystrokeTemplate);

        // 3. Final Decision
        if (isKeystrokePatternCorrect) {
            // Success! Both password and keystroke pattern match
            console.log("Login successful: Password and keystrokes match (basic check).");
            res.json({ success: true, message: 'Login successful' });
        } else {
            // Password correct, but keystroke pattern did not match
            console.log("Login failed: Keystroke pattern mismatch (basic check).");
            res.status(401).json({ success: false, message: 'Authentication failed (Typing pattern did not match expected rhythm)' });
        }
    } catch (error) {
        // Handle errors during bcrypt comparison or other processing
        console.error("Error during login processing:", error);
        res.status(500).json({ success: false, message: 'Internal server error during login' });
    }
});

// POST route to handle Registration attempts
app.post('/register', async (req, res) => {
    // Extract registration data from the request body
    const { username, password, keystrokes1, keystrokes2, keystrokes3 } = req.body;

    // --- Server-side Validation ---
    if (!username || !password || !keystrokes1 || !keystrokes2 || !keystrokes3) {
        return res.status(400).json({ success: false, message: 'Missing required registration data.' });
    }
     // Enforce minimum password length
     if (password.length < 8) {
         return res.status(400).json({ success: false, message: 'Password must be at least 8 characters long.' });
     }
     // Basic username validation (e.g., length, allowed characters - optional)
     if (username.length < 3) {
        return res.status(400).json({ success: false, message: 'Username must be at least 3 characters long.' });
     }

    console.log(`Registration attempt for username: ${username}`);
    loadUsers(); // Load current users before checking if username exists

    // Check if username is already taken
    if (users[username]) {
        console.log(`Registration failed: Username '${username}' already exists.`);
        return res.status(400).json({ success: false, message: 'Username already taken. Please choose another.' });
    }

    try {
        // --- Process Registration ---
        // 1. Hash the submitted password
        const passwordHash = await bcrypt.hash(password, saltRounds);
        console.log(`Password hashed successfully for ${username}.`);

        // 2. Extract features from all three keystroke attempts
        const features1 = extractFeatures(keystrokes1);
        const features2 = extractFeatures(keystrokes2);
        const features3 = extractFeatures(keystrokes3);
        // Combine all valid intervals into one array for template creation
        const allFeatures = [...features1, ...features2, ...features3];

        // 3. Create the keystroke template based on the combined features
        const keystrokeTemplate = createKeystrokeTemplate(allFeatures);

        // Check if template creation was successful (enough valid data)
        if (!keystrokeTemplate) {
             console.log(`Registration failed: Could not create keystroke template for ${username} (insufficient valid data).`);
             return res.status(400).json({ success: false, message: 'Could not register typing pattern. Please try typing the password fully and consistently in all fields.' });
        }

        // 4. Add the new user data (username, hashed password, template) to the in-memory 'users' object
        users[username] = {
            passwordHash: passwordHash,
            keystrokeTemplate: keystrokeTemplate
        };

        // 5. Save the updated 'users' object back to the users.json file
        saveUsers();

        // 6. Send a success response to the client
        console.log(`User '${username}' registered successfully.`);
        // Use 201 Created status code for successful resource creation
        res.status(201).json({ success: true, message: 'Registration successful!' });

    } catch (error) {
        // Handle any errors during hashing, template creation, or saving
        console.error("Error during registration processing:", error);
        res.status(500).json({ success: false, message: 'Internal server error during registration.' });
    }
});


// --- Start the Express Server ---
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
  console.log("User data will be loaded from/saved to users.json");
  console.log("Login page available at: http://localhost:3000/");
  console.log("Registration page available at: http://localhost:3000/register");
});
