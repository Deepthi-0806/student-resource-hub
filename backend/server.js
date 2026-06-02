const express = require("express");
const cors = require("cors");
const multer = require("multer");
const AWS = require("aws-sdk");
const { v4: uuidv4 } = require("uuid");
require("dotenv").config();

const dynamoDB = require("./dynamodb");
const { PutCommand, ScanCommand } = require("@aws-sdk/lib-dynamodb");

const app = express();

app.use(cors());
app.use(express.json());

// AWS CONFIG
AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
});

const s3 = new AWS.S3();

// multer
const upload = multer({ storage: multer.memoryStorage() });

/* ---------------- ROOT ---------------- */
app.get("/", (req, res) => {
  res.send("Student Resource Hub Backend Running");
});

/* ---------------- UPLOAD ---------------- */
app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;

    if (!file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }

    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: Date.now() + "-" + file.originalname,
      Body: file.buffer,
      ContentType: file.mimetype,
    };

    // upload to S3
    const result = await s3.upload(params).promise();

    // save to DynamoDB
    await dynamoDB.send(
      new PutCommand({
        TableName: "Notes",
        Item: {
          id: uuidv4(),
          subject: req.body.subject || "Unknown Subject",
          fileUrl: result.Location,
          uploadDate: new Date().toISOString(),
        },
      })
    );

    res.json({
      success: true,
      fileUrl: result.Location,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Upload failed" });
  }
});

/* ---------------- GET NOTES ---------------- */
app.get("/notes", async (req, res) => {
  try {
    const data = await dynamoDB.send(
      new ScanCommand({
        TableName: "Notes",
      })
    );

    res.json({
      success: true,
      notes: data.Items,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Fetch failed",
    });
  }
});

/* ---------------- START SERVER ---------------- */
app.listen(5000, () => {
  console.log("Server Running On Port 5000");
});