const express = require("express");
const { getAllProductController, createProductController } = require("../controllers/product.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../controllers/auth.controller");

const router = express.Router();


router.post('/', authMiddleware, authorizeRoles("seller"), createProductController);
router.get('/', getAllProductController);




module.exports = router;