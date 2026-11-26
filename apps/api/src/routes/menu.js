const express = require("express");
const database = require("../lib/database");
const { asyncHandler } = require("../lib/http");

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (request, response) => {
    const categories = await database.listMenuCategories({ activeOnly: true });
    const items = await database.listMenuItems({ availableOnly: true });

    response.json({ categories, items });
  })
);

module.exports = {
  menuRouter: router,
};
