/**
 * Frontend script for the keystroke dynamics login page.
 * - Captures keydown and keyup events on the password field.
 * - Records timestamps and key information.
 * - Sends username, password, and keystroke data to the server on form submission.
 */
document.addEventListener('DOMContentLoaded', () => {
    // Get references to the necessary HTML elements
    const passwordInput = document.getElementById('password');
    const loginForm = document.getElementById('loginForm');
    const usernameInput = document.getElementById('username'); // Get username input too

    // Array to store the sequence of keystroke event objects
    let keystrokeData = []; // Format: {key, code, type, timestamp}

    // --- Input Validation: Check if essential elements exist ---
    if (!passwordInput) {
        console.error("Fatal Error: Password input field with id 'password' not found!");
        alert("Login form is incorrectly set up. Please contact support."); // User-friendly message
        return; // Stop script execution
    }
    if (!loginForm) {
        console.error("Fatal Error: Login form with id 'loginForm' not found!");
        alert("Login form is incorrectly set up. Please contact support.");
        return; // Stop script execution
    }
     if (!usernameInput) {
        console.error("Fatal Error: Username input field with id 'username' not found!");
         alert("Login form is incorrectly set up. Please contact support.");
        return; // Stop script execution
    }

    // --- Event Listeners for Keystroke Capture ---

    /**
     * Handles the keydown event on the password input field.
     * Records the event details if it's a relevant key.
     * @param {KeyboardEvent} event - The keydown event object.
     */
    const handleKeyDown = (event) => {
        // Filter keys: Capture printable characters (key.length === 1),
        // Shift (needed for capitals/symbols), Backspace, Delete, and Enter.
        // Avoid capturing standalone modifiers like Ctrl, Alt, Meta, CapsLock directly.
        const relevantKeys = ['Backspace', 'Delete', 'Enter', 'Shift'];
        // Check if the key is a single character or one of the relevant control keys
        if (event.key.length === 1 || relevantKeys.includes(event.key)) {
             // Record keydown event details
             keystrokeData.push({
                 key: event.key,        // Logical key value (e.g., 'a', 'Shift')
                 code: event.code,      // Physical key code (e.g., 'KeyA', 'ShiftLeft')
                 type: 'keydown',       // Event type
                 timestamp: performance.now() // High-resolution timestamp
             });
             // console.log('Keydown:', event.key, event.code, performance.now().toFixed(2)); // Debugging
        }
    };

    /**
     * Handles the keyup event on the password input field.
     * Records the event details if it's a relevant key.
     * @param {KeyboardEvent} event - The keyup event object.
     */
    const handleKeyUp = (event) => {
        // Apply the same key filtering logic as keydown
        const relevantKeys = ['Backspace', 'Delete', 'Enter', 'Shift'];
        if (event.key.length === 1 || relevantKeys.includes(event.key)) {
            // Record keyup event details
            keystrokeData.push({
                key: event.key,
                code: event.code,
                type: 'keyup',
                timestamp: performance.now()
            });
            // console.log('Keyup:', event.key, event.code, performance.now().toFixed(2)); // Debugging
        }
    };

    /**
     * Handles the input event on the password field.
     * Clears the keystroke data if the field becomes empty.
     */
     const handleInput = () => {
         // If user clears the password field manually, reset the keystroke data
         if (passwordInput.value === '') {
             console.log('Password field cleared, resetting keystroke data.');
             keystrokeData = [];
         }
     };

    // Attach the event listeners to the password input field
    passwordInput.addEventListener('keydown', handleKeyDown);
    passwordInput.addEventListener('keyup', handleKeyUp);
    passwordInput.addEventListener('input', handleInput);


    // --- Form Submission Logic ---

    /**
     * Handles the submission of the login form.
     * Prevents default submission, collects data, sends it to the server,
     * and handles the response.
     * @param {Event} event - The form submission event object.
     */
    const handleFormSubmit = async (event) => {
        event.preventDefault(); // Prevent the browser's default form submission behavior

        // Get current values from the form fields
        const password = passwordInput.value;
        const username = usernameInput.value;

        // --- Frontend Validation ---
        if (!username || !password) {
            alert('Please enter both username and password.');
            return; // Stop submission if fields are empty
        }
        // Check for a minimum number of keystrokes (adjust as needed)
        // This helps ensure enough data was captured for analysis.
        const minKeystrokeEvents = 10; // Example: require at least 5 keydown/keyup pairs
        if (keystrokeData.length < minKeystrokeEvents) {
            alert(`Please type the password fully (at least ${minKeystrokeEvents / 2} characters). Keystroke data is too short.`);
            // Optionally clear the field and data to encourage retyping
            // passwordInput.value = '';
            // keystrokeData = [];
            return; // Stop submission
        }

        // Prepare the data payload object to be sent to the server
        const loginData = {
            username: username,
            password: password,     // The password string itself
            keystrokes: keystrokeData // The array of captured keystroke events
        };

        console.log('Sending login data to server:', JSON.stringify(loginData).substring(0, 500) + '...'); // Log snippet

        try {
            // Send the data to the '/login' endpoint using the Fetch API
            const response = await fetch('/login', {
                method: 'POST', // Specify the HTTP method
                headers: {
                    // Set the content type header to application/json
                    'Content-Type': 'application/json',
                },
                // Convert the JavaScript loginData object into a JSON string for the request body
                body: JSON.stringify(loginData),
            });

            // Attempt to parse the JSON response from the server
            let result;
            try {
                 result = await response.json();
            } catch (e) {
                console.error("Could not parse JSON response:", e);
                // Handle cases where the server might not return valid JSON (e.g., server error pages)
                 alert(`Login failed: Server returned an unexpected response (Status: ${response.status}). Check server logs.`);
                 return; // Stop processing
            }


            // --- Handle Server Response ---
            if (response.ok && result.success) {
                // Successful login (HTTP status 200-299 and success flag is true)
                alert('Login Successful!');
                // Optional: Redirect user to a dashboard or another page
                // window.location.href = '/dashboard';
            } else {
                // Login failed (either HTTP status indicates error or success flag is false)
                // Display the error message provided by the server, or a default message
                alert('Login Failed: ' + (result.message || 'An unknown error occurred. Please try again.'));
            }
        } catch (error) {
            // Handle network errors (e.g., server down, no connection)
            console.error('Network or fetch error during login request:', error);
            alert('Could not connect to the server. Please check your network connection and try again.');
        } finally {
             // --- Cleanup ---
             // Clear the password field for security after the attempt
             passwordInput.value = '';
             // Reset the captured keystroke data for the next attempt
             keystrokeData = [];
             console.log('Password field cleared and keystroke data reset.'); // For debugging
        }
    };

    // Attach the submit event listener to the form
    loginForm.addEventListener('submit', handleFormSubmit);

}); // End of DOMContentLoaded listener
