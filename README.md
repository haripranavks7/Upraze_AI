# How we are ? Why do you need us ? what is satisfied ?

# Upraze.in

A student-only virtual community platform built for VIT students.

Upraze.in helps students meet new people, share campus knowledge, vote on topics, post anonymous confessions, find outings, join gaming groups, and buy or sell useful items within the campus community.

## Features

- Google sign-in using Firebase Authentication
- Find My Match
  - One active request per user
  - Matches students using year and gender preferences
  - Secure server-side atomic matching
  - Instagram handles are revealed only after a successful match
- Upraze Brain
  - Students contribute short campus knowledge notes
  - Ask questions based on community knowledge
  - Gemini-powered responses through a secure server API
- Voting
  - Create anonymous 24-hour polls
  - One vote per signed-in account
  - Live poll results
- Confessions
  - Anonymous confessions
  - Likes and replies
  - 48-hour expiry
- Student Marketplace
  - Cash-only, campus-only listings
  - No online payment processing
  - Contact through Instagram after a request
- Meet up with strangers
  - Public outing posts
  - Gaming group posts
- Reddit section
  - Displays content from `r/vitcc`
- Creator section
  - Links to creator email, Instagram, and GitHub profiles

## Tech Stack

### Frontend

- HTML
- CSS
- Vanilla JavaScript

### Backend

- Firebase Authentication
- Cloud Firestore
- Firestore Security Rules
- Vercel Serverless Functions
- Firebase Admin SDK
- Google Gemini API

## Architecture

```text
Browser
  │
  ├── Firebase Authentication
  ├── Cloud Firestore
  │
  └── Vercel API Routes
       ├── /api/match
       └── /api/brain
            │
            ├── Firebase Admin SDK
            └── Gemini API
