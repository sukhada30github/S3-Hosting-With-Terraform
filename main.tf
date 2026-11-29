############################################################
# AeroSky Weather App - S3 Static Website Hosting (Terraform)
#
# Folder layout (keep everything in the same folder):
#   main.tf
#   index.html
#   style.css
#   script.js
#
# Run:
#   terraform init
#   terraform plan
#   terraform apply
#   terraform destroy   (to clean up)
############################################################

terraform {
  required_version = ">= 1.3.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
  }
}

############################################################
# Variables
############################################################

variable "aws_region" {
  description = "AWS region to deploy the bucket in"
  type        = string
  default     = "us-east-1"
}

variable "bucket_prefix" {
  description = "Prefix for the S3 bucket name (a random suffix is added to keep it globally unique)"
  type        = string
  default     = "my-aerosky-weather-app"
}

provider "aws" {
  region = var.aws_region
}

############################################################
# S3 Bucket
############################################################

resource "random_id" "suffix" {
  byte_length = 4
}

resource "aws_s3_bucket" "site" {
  bucket        = "${var.bucket_prefix}-${random_id.suffix.hex}"
  force_destroy = true # lets 'terraform destroy' delete the bucket even with files inside

  tags = {
    Name    = "AeroSky Weather App"
    Project = "aerosky"
  }
}

# Step 1 of README: turn off "Block all public access"
resource "aws_s3_bucket_public_access_block" "site" {
  bucket = aws_s3_bucket.site.id

  block_public_acls       = false
  block_public_policy     = false
  ignore_public_acls      = false
  restrict_public_buckets = false
}

# Step 2 of README: enable static website hosting
resource "aws_s3_bucket_website_configuration" "site" {
  bucket = aws_s3_bucket.site.id

  index_document {
    suffix = "index.html"
  }

  error_document {
    key = "index.html"
  }
}

# Step 4 of README: bucket policy for public read
resource "aws_s3_bucket_policy" "public_read" {
  bucket = aws_s3_bucket.site.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "PublicReadGetObject"
        Effect    = "Allow"
        Principal = "*"
        Action    = "s3:GetObject"
        Resource  = "${aws_s3_bucket.site.arn}/*"
      }
    ]
  })

  # Policy can only be attached after public access block is relaxed
  depends_on = [aws_s3_bucket_public_access_block.site]
}

############################################################
# Step 3 of README: upload application files
############################################################

locals {
  site_files = {
    "index.html" = "text/html"
    "style.css"  = "text/css"
    "script.js"  = "application/javascript"
  }
}

resource "aws_s3_object" "files" {
  for_each = local.site_files

  bucket       = aws_s3_bucket.site.id
  key          = each.key
  source       = "${path.module}/${each.key}"
  etag         = filemd5("${path.module}/${each.key}")
  content_type = each.value

  depends_on = [aws_s3_bucket_policy.public_read]
}

############################################################
# Outputs
############################################################

output "bucket_name" {
  description = "Name of the S3 bucket"
  value       = aws_s3_bucket.site.id
}

output "website_url" {
  description = "Open this URL in your browser (HTTP)"
  value       = "http://${aws_s3_bucket_website_configuration.site.website_endpoint}"
}
