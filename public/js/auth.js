const authForm = document.getElementById("auth-form");
const emailInput = document.getElementById("email-input");
const passwordInput = document.getElementById("password-input");
const submitBtn = document.getElementById("auth-submit-btn");
const errorBox = document.getElementById("error-message");
const toggleBtn = document.getElementById("toggle-auth-mode");
const toggleText = document.getElementById("toggle-text");
const authSubtitle = document.getElementById("auth-subtitle");
const usernameGroup = document.getElementById("username-group");
const usernameInput = document.getElementById("username-input");
const passwordHint = document.getElementById("password-hint");


let isSignup = false;

toggleBtn.addEventListener("click", () => {
  isSignup = !isSignup; 
  errorBox.classList.add("hidden"); 

  if (isSignup) {
    authSubtitle.textContent = "Create an account to start organizing.";
    submitBtn.textContent = "Sign Up";
    toggleText.textContent = "Already have an account?";
    toggleBtn.textContent = "Log In";
    usernameGroup.classList.remove("hidden");
    passwordHint.classList.remove("hidden");
    usernameInput.focus();
  } else {
    authSubtitle.textContent = "Welcome back! Sign in to view your tasks.";
    submitBtn.textContent = "Log In";
    toggleText.textContent = "Don't have an account?";
    toggleBtn.textContent = "Sign Up";
    usernameGroup.classList.add("hidden");
    passwordHint.classList.add("hidden");
  }
});


authForm.addEventListener("submit", async (event) => {
  event.preventDefault(); 
  
  errorBox.classList.add("hidden");
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email.includes("@") || !email.includes(".")) {
  showError("Please enter a valid email address.");
  return;
  }

  if (!email || !password) {
  showError("Please enter both your email and password.");
  return;
  }

  const username = usernameInput.value.trim();

  if (isSignup && !username) {
    showError("Please choose a username.");
    return;
  }

  if (isSignup && username.length > 40) {
    showError("Username must be 1–40 characters.");
    return;
  }

  submitBtn.disabled = true;
  const originalBtnText = submitBtn.textContent;
  submitBtn.textContent = "Please wait...";

  const endpoint = isSignup ? "/api/auth/signup" : "/api/auth/login";

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(isSignup ? { username, email, password } : { email, password }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      showError(data.error || "Something went wrong. Please try again.");
      return; 
    }

    window.location.href = "/app.html";
  } catch (networkError) {
    showError("Could not connect to the server. Make sure the backend is running.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalBtnText;
  }
});

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}
