const bcrypt = require("bcrypt");
const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question("Enter the manager password: ", async (password) => {
  try {
    if (!password || password.length < 12) {
      console.log("Use a password with at least 12 characters.");
      return;
    }

    const hash = await bcrypt.hash(password, 12);
    console.log("\nPassword hash:\n" + hash);
  } catch (error) {
    console.error("Could not generate password hash.");
  } finally {
    rl.close();
  }
});