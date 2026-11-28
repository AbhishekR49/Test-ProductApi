const { default: mongoose } = require("mongoose");
const bcrypt = require("bcrypt");

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  password: {
    type: String,
    required: true,
    minlength: 8,
  },
  role:{
    type: String,
    enum: ["user", "seller"],
    default: "user",
  },
  mobile: {
    type: String,
    minlength: 10,
    maxlength: 10,
  },
  passwordResetTokenHash: {
    type: String,
    default: null,
    select: false,
  },
  passwordResetExpires: {
    type: Date,
    default: null,
    select: false,
  },
});

userSchema.pre("save", function () {
  if (!this.isModified("password")) return;
  this.password = bcrypt.hashSync(this.password, 10);
});

const comparePass = function (password, hash) {
  return bcrypt.compareSync(password, hash);
}

const UserModel = mongoose.model("users", userSchema);
module.exports = { UserModel, comparePass };
