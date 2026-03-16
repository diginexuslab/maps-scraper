# Google Maps Scraper – MacOS Local Setup Guide

This document explains how to install all requirements and run the Google Maps Scraper locally on your machine.

---

## SYSTEM REQUIREMENTS

Make sure your system has the following installed:

• Node.js (version 18 or higher)
• npm (comes with Node.js)
• pnpm (package manager)
• Chromium browser for Playwright

Recommended Node version: v20+

To check Node installation:

node -v

If Node is not installed, download it from:
https://nodejs.org

---

## PROJECT INSTALLATION

1. Extract the project ZIP file.

2. Open a terminal and navigate to the project folder.

Example:

cd ~/Downloads/v0-completed-projects/maps\ scraper

3. Install pnpm globally (if not installed):

npm install -g pnpm

4. Install project dependencies:

pnpm install
pnpm add puppeteer
brew install chromium

This will install all required packages including:

* Next.js
* React
* Playwright
* Puppeteer
* Tailwind CSS
* Export utilities (PDF, CSV, XLSX)

---

## APPROVE BUILD SCRIPTS

pnpm blocks some install scripts for security.

Run the following command:

pnpm approve-builds

Select these packages:

• core-js
• puppeteer
• sharp

Press SPACE to select and ENTER to approve.

Then rebuild dependencies:

pnpm rebuild

---

## INSTALL PLAYWRIGHT BROWSERS

The scraper uses Playwright to control a browser.

Install Chromium for Playwright:

npx playwright install chromium

This downloads the required browser binaries.

Location example:

~/Library/Caches/ms-playwright/

---

## OPTIONAL: INSTALL SYSTEM CHROMIUM

On macOS with Homebrew:

brew install chromium

This step is optional but recommended.

---

## RUN THE DEVELOPMENT SERVER

Start the Next.js development server:

pnpm dev

If successful you will see:

Next.js started
Local: http://localhost:3000

---

## OPEN THE WEB APPLICATION

Open a browser and visit:

http://localhost:3000

If running on a local network you can also access it from:

http://YOUR_LOCAL_IP:3000

---

## TEST THE SCRAPER

Example input:

Keyword:
Pharmacy

Location:
Bahria Town Lahore

Radius:
10 km

Max Results:
50

Click **Start Scraping**.

The scraper will:

1. Open Google Maps
2. Search for businesses
3. Scroll listings
4. Extract business data
5. Visit websites
6. Extract emails

---

## EXPECTED OUTPUT

The results table will display:

• Business Name
• Rating
• Reviews
• Address
• Phone
• Website
• Email (if found)

---

## EXPORT FEATURES

You can export scraped results as:

• CSV
• Excel (XLSX)
• PDF

---

## COMMON ISSUES

1. Chromium not installed

Run:

npx playwright install chromium

2. Dependencies blocked by pnpm

Run:

pnpm approve-builds
pnpm rebuild

3. Port already in use

Run:

pnpm dev --port 3001

4. Scraper crashes

Restart server:

pnpm dev

---

## STOP THE SERVER

Press:

CTRL + C

---

## PROJECT STRUCTURE

app/
Frontend pages and API routes

components/
UI components

lib/
Scraper logic and utilities

public/
Static assets

styles/
Global CSS

---------------------------------------------------------------------
                        END OF FILE
---------------------------------------------------------------------







GOOGLE MAPS SCRAPER – WINDOWS INSTALLATION GUIDE
README.txt

==================================================
SYSTEM REQUIREMENTS
===================

Before running this project, make sure your system has the following installed:

• Windows 10 or Windows 11
• Node.js version 18 or higher (recommended v20+)
• npm (comes with Node.js)
• pnpm package manager
• Playwright Chromium browser

Optional but recommended:

• Git
• Visual Studio Code

==================================================
STEP 1 — INSTALL NODE.JS
========================

Download Node.js from the official website:

https://nodejs.org

Install the LTS or version 20+.

After installation, verify it in Command Prompt or PowerShell:

node -v

You should see something like:

v20.x.x

Also check npm:

npm -v

==================================================
STEP 2 — OPEN THE PROJECT
=========================

1. Extract the project ZIP file.

2. Open Command Prompt or PowerShell.

3. Navigate to the project folder.

Example:

cd Downloads\v0-completed-projects\maps-scraper

==================================================
STEP 3 — INSTALL PNPM
=====================

Install pnpm globally:

npm install -g pnpm

Verify installation:

pnpm -v

==================================================
STEP 4 — INSTALL PROJECT DEPENDENCIES
=====================================

Run the following command inside the project folder:

pnpm install

This installs all required dependencies including:

• Next.js
• React
• Playwright
• Puppeteer
• Tailwind CSS
• Export libraries (PDF, CSV, XLSX)

==================================================
STEP 5 — APPROVE BUILD SCRIPTS
==============================

pnpm blocks some build scripts by default for security.

Run:

pnpm approve-builds

Select the following packages using SPACE:

core-js
puppeteer
sharp

Press ENTER to approve.

Then rebuild the packages:

pnpm rebuild

==================================================
STEP 6 — INSTALL PLAYWRIGHT CHROMIUM
====================================

The scraper uses Playwright to control a browser.

Install Chromium browser for Playwright:

npx playwright install chromium

This will download the required browser binaries automatically.

==================================================
STEP 7 — RUN THE DEVELOPMENT SERVER
===================================

Start the development server:

pnpm dev

If everything works correctly, you will see something like:

Next.js started
Local: http://localhost:3000

==================================================
STEP 8 — OPEN THE WEB APPLICATION
=================================

Open your browser and go to:

http://localhost:3000

You should see the Google Maps Scraper interface.

==================================================
TEST THE SCRAPER
================

Example input:

Keyword:
Pharmacy

Location:
Bahria Town Lahore

Radius:
10 km

Max Results:
50

Click **Start Scraping**.

==================================================
WHAT THE SCRAPER DOES
=====================

The scraper will:

1. Open Google Maps
2. Search for businesses
3. Scroll through listings
4. Extract business data
5. Visit business websites
6. Attempt to extract email addresses

==================================================
RESULTS TABLE
=============

The app will display:

• Business Name
• Rating
• Reviews
• Address
• Phone
• Website
• Email (if available)

==================================================
EXPORT OPTIONS
==============

Results can be exported as:

• CSV
• Excel (XLSX)
• PDF

==================================================
COMMON ISSUES AND FIXES
=======================

1. Node not recognized

Reinstall Node.js and restart the terminal.

2. pnpm command not found

Run again:

npm install -g pnpm

3. Playwright browser missing

Run:

npx playwright install chromium

4. Port already in use

Run the server on another port:

pnpm dev --port 3001

5. Scraper crashes

Restart the server:

pnpm dev

==================================================
STOP THE SERVER
===============

Press:

CTRL + C

==================================================
PROJECT STRUCTURE
=================

app/
Frontend pages and API routes

components/
User interface components

lib/
Scraper logic and utilities

public/
Static files

styles/
CSS styling

==================================================
END OF FILE
===========

