# AeroSky Weather App — AWS S3 Deployment Guide

This application is built with vanilla HTML5, modern CSS3, and ES6 JavaScript. It runs fully client-side and is ready for static hosting on Amazon S3.

## Deployment Steps

1. **Create an S3 Bucket**:
   - Log into the AWS Management Console -> **S3**.
   - Click **Create bucket**.
   - Choose a unique bucket name (e.g., `my-aerosky-weather-app`).
   - Under **Block Public Access settings for this bucket**, uncheck "Block all public access" and acknowledge the warning.

2. **Enable Static Website Hosting**:
   - Open your bucket -> Go to the **Properties** tab.
   - Scroll down to **Static website hosting** -> Click **Edit**.
   - Select **Enable**.
   - Set **Index document** to `index.html`.
   - Click **Save changes**.

3. **Upload Application Files**:
   - Go to the **Objects** tab in your bucket.
   - Click **Upload**.
   - Drag and drop `index.html`, `style.css`, and `script.js`.
   - Click **Upload**.

4. **Configure Bucket Policy for Public Read**:
   - Go to the **Permissions** tab -> **Bucket Policy** -> Click **Edit**.
   - Paste the following policy (replace `my-aerosky-weather-app` with your actual bucket name):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::my-aerosky-weather-app/*"
    }
  ]
}