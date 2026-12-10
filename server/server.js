
import express from 'express'
import cors from 'cors'
import multer from 'multer'
import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import { fileURLToPath } from 'url'

// ------------------------------------
// INITIAL SETUP
// ------------------------------------

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 5000

// Render Persistent Disk: /var/data
// Local development: server folder
const storageDir = process.env.STORAGE_DIR || __dirname

// ------------------------------------
// CREATE REQUIRED FOLDERS
// ------------------------------------

const dataDir = path.join(storageDir, 'data')
const uploadDir = path.join(storageDir, 'uploads')

fs.mkdirSync(dataDir, { recursive: true })
fs.mkdirSync(uploadDir, { recursive: true })

// ------------------------------------
// MIDDLEWARE
// ------------------------------------

app.use(cors())
app.use(express.json())

// Serve uploaded images
app.use('/uploads', express.static(uploadDir))

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK' })
})

// ------------------------------------
// SQLITE DATABASE
// ------------------------------------

const db = new Database(
  path.join(dataDir, 'shoutouts.db')
)

db.pragma('journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    author TEXT NOT NULL,
    message TEXT NOT NULL,
    image TEXT NOT NULL,
    created_at TEXT NOT NULL,
    likes INTEGER DEFAULT 0
  )
`)

console.log('Database connected successfully!')

// ------------------------------------
// IMAGE UPLOAD CONFIGURATION
// ------------------------------------

const allowedMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp'
]

const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, uploadDir)
  },

  filename: (req, file, callback) => {
    let extension = '.jpg'

    if (file.mimetype === 'image/png') {
      extension = '.png'
    } else if (file.mimetype === 'image/webp') {
      extension = '.webp'
    }

    callback(null, crypto.randomUUID() + extension)
  }
})

const upload = multer({
  storage,

  limits: {
    fileSize: 5 * 1024 * 1024
  },

  fileFilter: (req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(
        new Error('Only PNG, JPG, and WEBP images are allowed.')
      )
    }

    callback(null, true)
  }
})

console.log('Image upload configuration ready!')

// ------------------------------------
// CREATE A NEW SHOUTOUT
// POST /api/posts
// ------------------------------------

app.post('/api/posts', upload.single('image'), (req, res) => {
  try {
    const { author, message } = req.body

    if (
      typeof author !== 'string' ||
      typeof message !== 'string' ||
      !author.trim() ||
      !message.trim() ||
      author.trim().length > 80 ||
      message.trim().length > 300
    ) {
      if (req.file) {
        fs.unlinkSync(req.file.path)
      }

      return res.status(400).json({
        error: 'Enter a valid name and message. Name must be 80 characters or fewer and message must be 300 characters or fewer.'
      })
    }

    if (!req.file) {
      return res.status(400).json({
        error: 'Please upload an image.'
      })
    }

    const result = db.prepare(`
      INSERT INTO posts (
        author,
        message,
        image,
        created_at
      )
      VALUES (?, ?, ?, ?)
    `).run(
      author.trim(),
      message.trim(),
      req.file.filename,
      new Date().toISOString()
    )

    const newPost = db.prepare(`
      SELECT * FROM posts
      WHERE id = ?
    `).get(result.lastInsertRowid)

    res.status(201).json(newPost)

  } catch (error) {
    console.error('Error creating shoutout:', error)

    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path)
    }

    res.status(500).json({
      error: 'Failed to create shoutout.'
    })
  }
})

// ------------------------------------
// GET ALL SHOUTOUTS
// GET /api/posts
// ------------------------------------

app.get('/api/posts', (req, res) => {
  try {
    const posts = db.prepare(`
      SELECT * FROM posts
      ORDER BY id DESC
    `).all()

    res.status(200).json(posts)

  } catch (error) {
    console.error('Error fetching posts:', error)

    res.status(500).json({
      error: 'Failed to fetch shoutouts.'
    })
  }
})

// ------------------------------------
// LIKE A SHOUTOUT
// POST /api/posts/:id/like
// ------------------------------------

app.post('/api/posts/:id/like', (req, res) => {
  try {
    const id = Number(req.params.id)

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'Invalid post ID.'
      })
    }

    const result = db.prepare(`
      UPDATE posts
      SET likes = likes + 1
      WHERE id = ?
    `).run(id)

    if (result.changes === 0) {
      return res.status(404).json({
        error: 'Shoutout not found.'
      })
    }

    const updatedPost = db.prepare(`
      SELECT * FROM posts
      WHERE id = ?
    `).get(id)

    res.status(200).json(updatedPost)

  } catch (error) {
    console.error('Error liking shoutout:', error)

    res.status(500).json({
      error: 'Failed to like shoutout.'
    })
  }
})

// ------------------------------------
// DELETE A SHOUTOUT
// DELETE /api/posts/:id
// ------------------------------------

app.delete('/api/posts/:id', (req, res) => {
  try {
    const id = Number(req.params.id)

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'Invalid post ID.'
      })
    }

    const post = db.prepare(`
      SELECT * FROM posts
      WHERE id = ?
    `).get(id)

    if (!post) {
      return res.status(404).json({
        error: 'Shoutout not found.'
      })
    }

    db.prepare(`
      DELETE FROM posts
      WHERE id = ?
    `).run(id)

    const imagePath = path.join(uploadDir, post.image)

    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath)
    }

    res.status(200).json({
      message: 'Shoutout deleted successfully.'
    })

  } catch (error) {
    console.error('Error deleting shoutout:', error)

    res.status(500).json({
      error: 'Failed to delete shoutout.'
    })
  }
})

// ------------------------------------
// GLOBAL ERROR HANDLER
// ------------------------------------

app.use((error, req, res, next) => {
  console.error('Backend error:', error.message)

  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'Image must be 5 MB or smaller.'
      })
    }

    return res.status(400).json({
      error: error.message
    })
  }

  if (error) {
    return res.status(400).json({
      error: error.message || 'Something went wrong.'
    })
  }

  next()
})

// ------------------------------------
// START SERVER
// ------------------------------------

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend running on port ${PORT}`)
  console.log(`Storage directory: ${storageDir}`)
})
