
import { useState, useEffect, useRef } from 'react'
import {
  getPosts,
  createPost,
  likePost,
  deletePost,
  API_BASE
} from './api'
import './App.css'

function App() {
  const [author, setAuthor] = useState('')
  const [message, setMessage] = useState('')
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState('')

  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [error, setError] = useState('')

  const [showBoard, setShowBoard] = useState(false)

  // Camera states
  const [cameraOpen, setCameraOpen] = useState(false)
  const videoRef = useRef(null)
  const cameraStreamRef = useRef(null)

  // Fetch all shoutouts
  async function loadPosts() {
    try {
      setFetching(true)
      const data = await getPosts()
      setPosts(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setFetching(false)
    }
  }

  useEffect(() => {
    loadPosts()
  }, [])

  // Image preview
  useEffect(() => {
    if (!image) {
      setPreview('')
      return
    }

    const url = URL.createObjectURL(image)
    setPreview(url)

    return () => URL.revokeObjectURL(url)
  }, [image])

  // Attach camera stream to video
  useEffect(() => {
    if (cameraOpen && videoRef.current && cameraStreamRef.current) {
      videoRef.current.srcObject = cameraStreamRef.current
    }
  }, [cameraOpen])

  // Stop camera
  function stopCamera() {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop())
      cameraStreamRef.current = null
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }

    setCameraOpen(false)
  }

  // Release camera when component is removed
  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach(track => track.stop())
      }
    }
  }, [])

  // Open camera
  async function startCamera() {
    setError('')

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is not supported. Please use HTTPS or a supported browser.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' }
        },
        audio: false
      })

      cameraStreamRef.current = stream
      setCameraOpen(true)
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Camera permission denied. Please allow camera access in your browser.')
      } else if (err.name === 'NotFoundError') {
        setError('No camera was found on this device.')
      } else {
        setError('Unable to open camera. Please check your camera permissions.')
      }
    }
  }

  // Capture photo
  function capturePhoto() {
    const video = videoRef.current

    if (!video || !video.videoWidth) {
      setError('Camera is not ready. Please try again.')
      return
    }

    const canvas = document.createElement('canvas')

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    const context = canvas.getContext('2d')
    context.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(blob => {
      if (!blob) {
        setError('Unable to capture photo. Please try again.')
        return
      }

      const file = new File(
        [blob],
        `shoutout-${Date.now()}.jpg`,
        { type: 'image/jpeg' }
      )

      if (file.size > 5 * 1024 * 1024) {
        setError('Captured image is larger than 5 MB. Please try again.')
        return
      }

      setImage(file)
      setError('')
      stopCamera()
    }, 'image/jpeg', 0.85)
  }

  // Validate selected image
  function handleImageChange(event) {
    const file = event.target.files[0]
    setError('')

    if (!file) {
      setImage(null)
      return
    }

    const allowed = [
      'image/png',
      'image/jpeg',
      'image/webp'
    ]

    if (!allowed.includes(file.type)) {
      setError('Only PNG, JPG and WEBP images are allowed.')
      event.target.value = ''
      setImage(null)
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.')
      event.target.value = ''
      setImage(null)
      return
    }

    setImage(file)
  }

  // Upload a new shoutout
  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!author.trim() || !message.trim() || !image) {
      setError('Please enter your name, message and select or capture an image.')
      return
    }

    if (author.trim().length > 80 || message.trim().length > 300) {
      setError('Name limit is 80 characters and message limit is 300.')
      return
    }

    const formData = new FormData()
    formData.append('author', author.trim())
    formData.append('message', message.trim())
    formData.append('image', image)

    try {
      setLoading(true)

      const newPost = await createPost(formData)

      setPosts(prev => [newPost, ...prev])

      setAuthor('')
      setMessage('')
      setImage(null)

      event.target.reset()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Like a shoutout
  async function handleLike(id) {
    setError('')

    try {
      const updated = await likePost(id)

      setPosts(prev =>
        prev.map(post =>
          post.id === id ? updated : post
        )
      )
    } catch (err) {
      setError(err.message)
    }
  }

  // Delete a shoutout
  async function handleDelete(id) {
    const confirmed = window.confirm('Delete this shoutout?')

    if (!confirmed) return

    setError('')

    try {
      await deletePost(id)

      setPosts(prev =>
        prev.filter(post => post.id !== id)
      )
    } catch (err) {
      setError(err.message)
    }
  }

  // WELCOME HOMEPAGE
  if (!showBoard) {
    return (
      <div className="home-page">

        <nav className="home-nav">
          <h2>✦ Team Moments</h2>
          <span>Celebrate the little things</span>
        </nav>

        <main className="home-hero">

          <p className="eyebrow">MADE FOR YOUR TEAM</p>

          <h1>
            Every team has a story.
            <br />
            <span>Share yours.</span>
          </h1>

          <p className="home-description">
            Celebrate achievements, share memories, and appreciate
            the people who make every day special.
          </p>

          <button
            className="explore-button"
            onClick={() => setShowBoard(true)}
          >
            Explore Shoutouts →
          </button>

          <div className="home-features">

            <div>
              <span>✦</span>
              <h3>Celebrate Wins</h3>
              <p>Appreciate great work.</p>
            </div>

            <div>
              <span>♡</span>
              <h3>Share Memories</h3>
              <p>Keep special moments alive.</p>
            </div>

            <div>
              <span>✧</span>
              <h3>Build Connections</h3>
              <p>Make teamwork memorable.</p>
            </div>

          </div>
        </main>

        <footer className="home-footer">
          Made for the moments that matter ✦
        </footer>

      </div>
    )
  }

  // SHOUTOUT BOARD
  return (
    <div className="app">

      <header className="header">
        <h2>✦ Shoutboard</h2>

        <button
          type="button"
          className="home-button"
          onClick={() => setShowBoard(false)}
        >
          ← Home
        </button>
      </header>

      <main>

        <section className="hero">
          <p className="eyebrow">TEAM MOMENTS</p>

          <h1>
            Good work deserves
            <br />
            a little <span>shoutout.</span>
          </h1>

          <p>
            Share the wins, memories, and moments
            that make your team great.
          </p>
        </section>

        {/* CREATE SHOUTOUT */}
        <section className="composer">

          <h2>Give someone a shoutout</h2>

          <form onSubmit={handleSubmit}>

            <label>
              Your name

              <input
                type="text"
                placeholder="Who's sharing?"
                value={author}
                onChange={e => setAuthor(e.target.value)}
                maxLength={80}
              />
            </label>

            <label>
              Your message

              <textarea
                placeholder="Celebrate a teammate or share a moment..."
                value={message}
                onChange={e => setMessage(e.target.value)}
                maxLength={300}
              />
            </label>

            {/* GALLERY UPLOAD */}
            <label>
              Upload a photo (PNG, JPG, WEBP - Max 5 MB)

              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImageChange}
              />
            </label>

            {/* CAMERA FEATURE */}
            <div className="camera-section">

              <button
                type="button"
                className="camera-button"
                onClick={startCamera}
                disabled={cameraOpen}
              >
                📸 Open Camera
              </button>

              {cameraOpen && (
                <div className="camera-preview">

                  <h3>Camera Preview</h3>

                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="camera-video"
                  />

                  <div className="camera-actions">

                    <button
                      type="button"
                      onClick={capturePhoto}
                    >
                      📷 Capture Photo
                    </button>

                    <button
                      type="button"
                      className="remove-button"
                      onClick={stopCamera}
                    >
                      Close Camera
                    </button>

                  </div>

                </div>
              )}

            </div>

            {/* IMAGE PREVIEW */}
            {preview && (
              <div className="preview">

                <h3>Image Preview</h3>

                <img
                  src={preview}
                  alt="Selected or captured preview"
                />

                <button
                  type="button"
                  className="remove-button"
                  onClick={() => setImage(null)}
                >
                  Remove Image
                </button>

                <button
                  type="button"
                  onClick={startCamera}
                >
                  📸 Retake Photo
                </button>

              </div>
            )}

            {error && (
              <p className="error">{error}</p>
            )}

            <button type="submit" disabled={loading}>
              {loading ? 'Uploading...' : '✦ Share shoutout'}
            </button>

          </form>
        </section>

        {/* SHOUTOUT FEED */}
        <section className="feed">

          <h2>Little moments, big wins</h2>

          {error && (
            <p className="error">{error}</p>
          )}

          {fetching ? (
            <p>Loading shoutouts...</p>
          ) : posts.length === 0 ? (

            <div className="empty">
              <div>📸</div>
              <h3>Your board is a blank canvas.</h3>
              <p>Share the first moment worth celebrating.</p>
            </div>

          ) : (

            <div className="posts">

              {posts.map(post => (

                <article className="post" key={post.id}>

                  <img
                    className="post-image"
                    src={`${API_BASE}/uploads/${encodeURIComponent(post.image)}`}
                    alt="Team moment"
                  />

                  <div className="post-content">

                    <h3>{post.author}</h3>

                    <p>{post.message}</p>

                    <small>
                      {new Date(post.created_at).toLocaleString()}
                    </small>

                    <div className="post-actions">

                      <button
                        type="button"
                        onClick={() => handleLike(post.id)}
                      >
                        ♥ {post.likes}
                      </button>

                      <button
                        type="button"
                        className="remove-button"
                        onClick={() => handleDelete(post.id)}
                      >
                        Delete
                      </button>

                    </div>
                  </div>

                </article>

              ))}

            </div>
          )}

        </section>

      </main>

      <footer>
        Made for the moments that matter ✦
      </footer>

    </div>
  )
}

export default App
