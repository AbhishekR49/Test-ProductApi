const {UserModel} = require("../models/user.model");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
const path = require("node:path");
const ejs = require("ejs");
const cacheInstance = require("../config/redis");
const sendMailToUser = require("../config/mailer");
const asyncHandler = require("../utills/asyncHandler");
const ApiError = require("../utills/ApiError");

const forgotPasswordController = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (typeof email !== "string" || !email.trim()) {
    return res.status(400).render("forgot-password", {
      message: "Please enter your email address.",
    });
  }

  const requiredEmailSettings = [
    process.env.MAIL_USER,
    process.env.MAIL_PASS,
    process.env.APP_URL,
  ];

  if (requiredEmailSettings.some((setting) => !setting)) {
    throw new ApiError("Email service is not configured correctly", 500);
  }

  const user = await UserModel.findOne({ email: email.trim() });

  if (user) {
    const resetToken = crypto.randomBytes(32).toString("hex");
    user.passwordResetTokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
    user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    const resetUrl =
      `${process.env.APP_URL.replace(/\/$/, "")}` +
      `/api/auth/reset-password/${resetToken}`;
    const html = await ejs.renderFile(
      path.join(__dirname, "../views/reset-email.ejs"),
      { resetUrl },
    );

    await sendMailToUser(
      user.email,
      "Reset your password",
      html,
    );
  }

  return res.status(200).render("forgot-password", {
    message: "If an account exists for that email, a reset link has been sent.",
  });
});

const registerController = asyncHandler(async (req, res) => {
    // 1 take user data from frontend
    let { name, email, password, mobile,role } = req.body;

    if (!name || !email || !password)
     throw new ApiError("All fields are required",400);

    // 2. is existed user
    let isExisted = await UserModel.findOne({ email });

    if (isExisted)
      throw new ApiError("User already exists",400);

    // 4. create/save user in db
    let user = await UserModel.create({
      name,
      email,
      password,
      mobile,
      role
    });

    // 5. create token
    let token = jwt.sign({ id: user._id }, process.env.JWT_SECRET_KEY, {
      expiresIn: "1h",
    });

    // 6. store in cookies
    res.cookie("token", token);

    // 7. send response
    return res.status(201).json({
      success: true,
      message: "User registered",
      data: user,
    });
  
});

const loginController = asyncHandler(async (req, res) => {
    // 1. receive email and password
    let { email, password } = req.body;

    if (!email || !password){
      throw new ApiError("All fields are required",400);
    }

    // 2. check user exists or not
    let isExisted = await UserModel.findOne({ email });

    if (!isExisted){
      throw new ApiError("User not found",404);
    }

    // 3. check password
    let comparePass = bcrypt.compareSync(password, isExisted.password);

    if (!comparePass){
      throw new ApiError("invalid credientials",401);
    }

    // 4. generate token
    let token = jwt.sign({ id: isExisted._id }, process.env.JWT_SECRET_KEY, {
      expiresIn: "1h",
    });

    // 5. save in cookies
    res.cookie("token", token);

    // 6. send response
    return res.status(200).json({
      success: true,
      message: "User loggedIn",
      data: isExisted,
    });
});

const logoutController = asyncHandler(async (req, res) => {
     let token = req.cookies.token;

    if (!token){
      throw new ApiError("Unothorised request",400);
    }

     let decode = jwt.verify(token, process.env.JWT_SECRET_KEY);

    let restTime = Math.floor(decode.exp - Date.now() / 1000);

    await cacheInstance.set(token, "blacklisted", "EX", restTime);

    res.clearCookie("token");
    
    return res.status(200).json({
      message: "user logged out",
      success: true,
    });
});  

const authorizeRoles = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) {
    return next(new ApiError(
      `Role '${req.user?.role}' is not allowed to access this resource`,
      403,
    ));
  }
  next();
};

module.exports = {
  forgotPasswordController,
  registerController,
  loginController,
  logoutController,
  authorizeRoles,
};
