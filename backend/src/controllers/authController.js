
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const managerEmail = process.env.MANAGER_EMAIL;
    const managerPasswordHash = process.env.MANAGER_PASSWORD_HASH;
    const jwtSecret = process.env.JWT_SECRET;

    if (!managerEmail || !managerPasswordHash || !jwtSecret) {
      return res.status(500).json({
        success: false,
        message: "Manager authentication is not configured.",
      });
    }

    const emailMatches =
      email.trim().toLowerCase() === managerEmail.trim().toLowerCase();

    const passwordMatches = await bcrypt.compare(
      password,
      managerPasswordHash,
    );

    if (!emailMatches || !passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const token = jwt.sign(
      { role: "manager" },
      jwtSecret,
      { expiresIn: "15m" },
    );

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: {
        email: managerEmail,
        role: "manager",
      },
    });
  } catch (error) {
    console.error("Manager login error:", error);

    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred.",
    });
  }
};
