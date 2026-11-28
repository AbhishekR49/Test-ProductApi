const jwt = require("jsonwebtoken");
const { UserModel } = require("../models/user.model");
const cacheInstance = require("../config/redis");

const authMiddleware = async (req, res, next) => {
  try {
    let token = req.cookies.token;

    if (!token)
      return res.status(404).json({
        message: "Token not found",
        success: false,
      });

      let isBlacklisted = false;

      try {
        isBlacklisted = await cacheInstance.get(token);
      } catch (error) {
        console.error("Redis blacklist lookup failed:", error.message);
      }

      if (isBlacklisted) {
        return res.status(400).json({
          success: false,
          message: "Invalid or logged out session",
        });
      }

    let decode = jwt.verify(token, process.env.JWT_SECRET_KEY);

    if (!decode)
      return res.status(401).json({
        success: false,
        message: "Unauthorized request",
      });

    let user = await UserModel.findById(decode.id);

    req.user = user;
    next();
  } catch (error) {
    return next(error);
  }
};

module.exports = authMiddleware;
