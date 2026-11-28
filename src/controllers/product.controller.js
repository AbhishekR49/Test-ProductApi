const ProductModel = require("../models/product.model");
const asyncHandler = require("../utills/asyncHandler");
const ApiError = require("../utills/ApiError");
const cacheInstance = require("../config/redis");


const createProductController = asyncHandler(async (req, res) => {
  const { name, amount, currency, description, category, quantity } = req.body;

  if (
    typeof name !== "string" ||
    !name.trim() ||
    amount === undefined ||
    quantity === undefined
  ) {
    throw new ApiError("Name, amount and quantity are required", 400);
  }

  const parsedAmount = Number(amount);
  const parsedQuantity = Number(quantity);

  if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
    throw new ApiError("Amount must be a non-negative number", 400);
  }

  if (!Number.isInteger(parsedQuantity) || parsedQuantity < 0) {
    throw new ApiError("Quantity must be a non-negative integer", 400);
  }

  const newProduct = await ProductModel.create({
    seller_id: req.user._id,
    name: name.trim(),
    price: {
      amount: parsedAmount,
      currency,
    },
    description,
    category,
    quantity: parsedQuantity,
  });

  try {
    await cacheInstance.del("products");
  } catch (error) {
    console.error("Redis product cache invalidation failed:", error.message);
  }

  return res.status(201).json({
    success: true,
    message: "Product created",
    data: newProduct,
  });
});

const getAllProductController = asyncHandler(async (req, res) => {
  let productsInCache;

  try {
    productsInCache = await cacheInstance.get("products");
  } catch (error) {
    console.error("Redis product cache lookup failed:", error.message);
  }

  if (productsInCache) {
    let products = JSON.parse(productsInCache);

    console.log("return products from Cache");

    return res.status(200).json({
      success: true,
      message: "products fetched successfully",
      data: products,
    });
  }

  console.log("return products from DB");
  let products = await ProductModel.find();

  try {
    await cacheInstance.set("products", JSON.stringify(products));
  } catch (error) {
    console.error("Redis product cache write failed:", error.message);
  }

  return res.status(200).json({
    success: true,
    message: "products fetched successfully",
    data: products,
  });
});



module.exports ={
    createProductController,
    getAllProductController
}