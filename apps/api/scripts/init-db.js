require("dotenv").config();

const database = require("../src/lib/database");

database
  .ensureDatabase()
  .then(() => {
    console.log("H9 local database is ready.");
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
