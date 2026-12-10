
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

// Used to construct image URLs in App.jsx
export const API_BASE = API_URL.replace(/\/api\/?$/, '')

// Fetch all shoutouts
export async function getPosts() {
  const response = await fetch(`${API_URL}/posts`)

  if (!response.ok) {
    throw new Error('Failed to fetch shoutouts.')
  }

  return response.json()
}

// Create a shoutout
export async function createPost(formData) {
  const response = await fetch(`${API_URL}/posts`, {
    method: 'POST',
    body: formData
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Failed to create shoutout.')
  }

  return data
}

// Like a shoutout
export async function likePost(id) {
  const response = await fetch(`${API_URL}/posts/${id}/like`, {
    method: 'POST'
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Failed to like shoutout.')
  }

  return data
}

// Delete a shoutout
export async function deletePost(id) {
  const response = await fetch(`${API_URL}/posts/${id}`, {
    method: 'DELETE'
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Failed to delete shoutout.')
  }

  return data
}
