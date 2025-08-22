/**
 * Frontend script for the user registration page.
 * - Captures keystrokes for three password input fields.
 * - Validates password matching and minimum length.
 * - Sends registration data (username, password, keystroke data arrays) to the server.
 */
document.addEventListener('DOMContentLoaded', () => {
    // Get references to form elements
    const registerForm = document.getElementById('registerForm');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const password2Input = document.getElementById('password2');
    const password3Input = document.getElementById('password3');
    const matchError = document.getElementById('match-error');
    const usernameError = document.getElementById('username-error');
    const passwordError = document.getElementById('password-error');

    // Arrays to store keystroke data for each password attempt
    let keystrokeData1 = [];
    let keystrokeData2 = [];
    let keystrokeData3 = [];

    // --- Input Validation: Check if essential elements exist ---
    if (!registerForm || !usernameInput || !passwordInput || !password2Input || !password3Input || !matchError || !usernameError || !passwordError) {
        console.error("Fatal Error: One or more registration form elements are missing! Check HTML IDs.");
        alert("Registration form is incorrectly set up. Please contact support.");
        return; // Stop script execution
    }

    /**
     * Generic keystroke capture function attached to an input element.
     * Records key, code, type (keydown/keyup), and high-resolution timestamp.
     * @param {KeyboardEvent} event - The keyboard event.
     * @param {Array} dataArray - The array to store the keystroke data in.
     */
    const captureKeystroke = (event, dataArray) => {
        // Define keys relevant for timing analysis (printable chars + essential controls)
        const relevantKeys = ['Backspace', 'Delete', 'Enter', 'Shift'];
        // Capture single characters or the specified relevant keys
        if (event.key.length === 1 || relevantKeys.includes(event.key)) {
            dataArray.push({
                key: event.key,        // Logical key value (e.g., 'a', 'Shift')
                code: event.code,      // Physical key code (e.g., 'KeyA', 'ShiftLeft')
                type: event.type,      // 'keydown' or 'keyup'
                timestamp: performance.now() // High-resolution timer for accurate intervals
            });
            // console.log(`${event.type} on ${event.target.id}:`, event.key, performance.now().toFixed(2)); // Intensive Debugging
        }
    };

     /**
     * Clears the associated keystroke data array if the input field's value becomes empty.
     * @param {InputEvent} event - The input event.
     * @param {Array} dataArray - The keystroke data array to clear.
     */
    const handleInputClear = (event, dataArray) => {
        if (event.target.value === '') {
            console.log(`Input cleared for ${event.target.id}, resetting its keystroke data.`);
            // Efficiently clear the array
            dataArray.length = 0;
        }
    };

    // Attach event listeners to capture keystrokes for each password field
    passwordInput.addEventListener('keydown', (e) => captureKeystroke(e, keystrokeData1));
    passwordInput.addEventListener('keyup', (e) => captureKeystroke(e, keystrokeData1));
    passwordInput.addEventListener('input', (e) => handleInputClear(e, keystrokeData1)); // Clear data if field is emptied

    password2Input.addEventListener('keydown', (e) => captureKeystroke(e, keystrokeData2));
    password2Input.addEventListener('keyup', (e) => captureKeystroke(e, keystrokeData2));
    password2Input.addEventListener('input', (e) => handleInputClear(e, keystrokeData2));

    password3Input.addEventListener('keydown', (e) => captureKeystroke(e, keystrokeData3));
    password3Input.addEventListener('keyup', (e) => captureKeystroke(e, keystrokeData3));
    password3Input.addEventListener('input', (e) => handleInputClear(e, keystrokeData3));


    // --- Form Submission Handler ---
    registerForm.addEventListener('submit', async (event) => {
        event.preventDefault(); // Prevent default form submission behavior

        // --- Clear previous error messages ---
        matchError.style.display = 'none';
        usernameError.style.display = 'none';
        usernameError.textContent = ''; // Clear text content
        passwordError.style.display = 'none';
        passwordError.textContent = ''; // Clear text content

        // Get current values from form fields
        const username = usernameInput.value.trim(); // Remove leading/trailing whitespace
        const password = passwordInput.value;
        const password2 = password2Input.value;
        const password3 = password3Input.value;

        // --- Frontend Validation ---
        let isValid = true; // Flag to track validation status

        // Validate Username
        if (!username) {
            usernameError.textContent = 'Username is required.';
            usernameError.style.display = 'block';
            isValid = false;
        } else if (username.length < 3) {
             usernameError.textContent = 'Username must be at least 3 characters long.';
             usernameError.style.display = 'block';
             isValid = false;
        }

        // Validate Password Length
        const minPasswordLength = 8;
        if (password.length < minPasswordLength) {
             passwordError.textContent = `Password must be at least ${minPasswordLength} characters long.`;
             passwordError.style.display = 'block';
             // Only set isValid to false if it wasn't already false from username check
             if (isValid) isValid = false;
        }

        // Validate Password Matching
        if (password !== password2 || password !== password3) {
            matchError.style.display = 'block'; // Show mismatch error
            isValid = false; // Passwords must match
        }

        // Validate Keystroke Data Collection (basic check for non-empty arrays)
        const minKeystrokeEvents = 10; // Heuristic: expect at least 5 keydown/keyup pairs
        if (keystrokeData1.length < minKeystrokeEvents || keystrokeData2.length < minKeystrokeEvents || keystrokeData3.length < minKeystrokeEvents) {
             alert(`Please ensure you type the password fully and naturally in all three fields (at least ${minPasswordLength} characters each). Keystroke data seems incomplete.`);
             isValid = false;
        }

        // If any validation check failed, stop the submission process
        if (!isValid) {
            console.log("Frontend validation failed.");
            return;
        }

        // --- Prepare Data Payload for Server ---
        const registrationData = {
            username: username,
            password: password, // Send only the first password entry
            // Send all three sets of keystroke data for template creation
            keystrokes1: keystrokeData1,
            keystrokes2: keystrokeData2,
            keystrokes3: keystrokeData3
        };

        // Log part of the data being sent (avoid logging full passwords/keystrokes in production)
        console.log('Sending registration data to server:', JSON.stringify({ username: username, lengths: [keystrokeData1.length, keystrokeData2.length, keystrokeData3.length] }));

        // --- Send Data to Server via Fetch API ---
        try {
            // Send POST request to the /register endpoint
            const response = await fetch('/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json', // Indicate JSON payload
                },
                body: JSON.stringify(registrationData), // Convert data to JSON string
            });

            // Parse the JSON response from the server
            const result = await response.json();

            // --- Handle Server Response ---
            if (response.ok && result.success) {
                // Registration successful
                alert('Registration Successful! You can now log in.');
                window.location.href = '/'; // Redirect to login page
            } else {
                // Registration failed - display error message from server
                alert('Registration Failed: ' + (result.message || 'An unknown server error occurred.'));
                // If server indicates username is taken, show specific error
                if (result.message && result.message.toLowerCase().includes('username already taken')) {
                    usernameError.textContent = result.message;
                    usernameError.style.display = 'block';
                }
            }

        } catch (error) {
            // Handle network errors (server unreachable, etc.)
            console.error('Network or fetch error during registration:', error);
            alert('Could not connect to the server for registration. Please check your network connection and try again.');
        } finally {
            // --- Cleanup After Attempt ---
            // Clear password fields for security
             passwordInput.value = '';
             password2Input.value = '';
             password3Input.value = '';
             // Reset keystroke data arrays
             keystrokeData1.length = 0;
             keystrokeData2.length = 0;
             keystrokeData3.length = 0;
             console.log('Registration attempt finished. Password fields cleared and keystroke data reset.');
        }
    }); // End of form submit listener

}); // End of DOMContentLoaded listener
