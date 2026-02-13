import { useState, useRef, useEffect, useCallback, createContext, useContext } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'

const AuthContext = createContext(null)

function useAuth() {
  return useContext(AuthContext)
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      fetchMe(token)
    } else {
      setLoading(false)
    }
  }, [])

  const fetchMe = async (token) => {
    try {
      const response = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      if (response.ok) {
        const data = await response.json()
        setUser(data)
      } else {
        localStorage.removeItem('token')
      }
    } catch {
      localStorage.removeItem('token')
    }
    setLoading(false)
  }

  const login = async (email, password) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.detail || '登录失败')
    }
    const data = await response.json()
    localStorage.setItem('token', data.access_token)
    setUser(data.user)
    return data
  }

  const register = async (email, username, password) => {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, username, password })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.detail || '注册失败')
    }
    const data = await response.json()
    localStorage.setItem('token', data.access_token)
    setUser(data.user)
    return data
  }

  const logout = () => {
    localStorage.removeItem('token')
    setUser(null)
  }

  const getAuthHeaders = useCallback(() => {
    const token = localStorage.getItem('token')
    return token ? { 'Authorization': `Bearer ${token}` } : {}
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, getAuthHeaders }}>
      {children}
    </AuthContext.Provider>
  )
}

function AuthPage({ onToggleMode }) {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')
  const { login, register } = useAuth()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    
    if (isLogin) {
      if (!email || !password) {
        setError('请填写邮箱和密码')
        return
      }
    } else {
      if (!email || !username || !password) {
        setError('请填写所有字段')
        return
      }
      if (username.length < 3 || username.length > 50) {
        setError('用户名长度必须在3-50个字符之间')
        return
      }
      if (password.length < 6) {
        setError('密码长度至少为6位')
        return
      }
      if (!/\d/.test(password)) {
        setError('密码必须包含至少一个数字')
        return
      }
      if (!/[a-zA-Z]/.test(password)) {
        setError('密码必须包含至少一个字母')
        return
      }
    }
    
    setLoading(true)
    
    try {
      if (isLogin) {
        await login(email, password)
        setSuccess('登录成功！')
      } else {
        await register(email, username, password)
        setSuccess('注册成功！')
      }
    } catch (err) {
      setError(err.message)
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-primary)' }}>
      <div className="w-full max-w-md p-8 rounded-xl shadow-lg" style={{ backgroundColor: 'var(--bg-secondary)' }}>
        <h2 className="text-2xl font-bold text-center mb-6">
          {isLogin ? '登录' : '注册'} ChatGPT Clone
        </h2>
        
        {error && (
          <div className="mb-4 p-3 rounded-lg text-sm text-red-500" style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)' }}>
            {error}
          </div>
        )}
        
        {success && (
          <div className="mb-4 p-3 rounded-lg text-sm text-green-500" style={{ backgroundColor: 'rgba(16, 163, 127, 0.1)' }}>
            {success}
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">邮箱</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              style={{ backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              placeholder="请输入邮箱"
              required
            />
          </div>
          
          {!isLogin && (
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">用户名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                style={{ backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
                placeholder="请输入用户名"
                required
              />
            </div>
          )}
          
          <div className="mb-6">
            <label className="block text-sm font-medium mb-2">密码</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              style={{ backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              placeholder="请输入密码"
              required
              minLength={6}
            />
          </div>
          
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg font-medium text-white transition disabled:opacity-50"
            style={{ backgroundColor: '#10a37f' }}
          >
            {loading ? '处理中...' : (isLogin ? '登录' : '注册')}
          </button>
        </form>
        
        <div className="mt-4 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          {isLogin ? '还没有账号？' : '已有账号？'}
          <button
            onClick={() => { setIsLogin(!isLogin); setError('') }}
            className="ml-1 text-green-500 hover:underline"
          >
            {isLogin ? '立即注册' : '立即登录'}
          </button>
        </div>
      </div>
    </div>
  )
}

function ChatApp() {
  const [conversations, setConversations] = useState([])
  const [currentConversation, setCurrentConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isDark, setIsDark] = useState(() => {
    const savedTheme = localStorage.getItem('theme')
    return savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)
  })
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [editingTitle, setEditingTitle] = useState(null)
  const [editTitleValue, setEditTitleValue] = useState('')
  const [editingMessage, setEditingMessage] = useState(null) // message id being edited
  const [editMessageValue, setEditMessageValue] = useState('')
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const editInputRef = useRef(null)
  const editMessageRef = useRef(null)
  const { user, logout, getAuthHeaders } = useAuth()

  // Initialize theme
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    localStorage.setItem('theme', isDark ? 'dark' : 'light')
  }, [isDark])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    inputRef.current?.focus()
  }, [currentConversation])

  useEffect(() => {
    if (editingTitle && editInputRef.current) {
      editInputRef.current.focus()
      editInputRef.current.select()
    }
  }, [editingTitle])

  const fetchConversations = useCallback(async () => {
    if (!user) return
    try {
      const response = await fetch('/api/conversations', {
        headers: getAuthHeaders()
      })
      if (!response.ok) {
        setConversations([])
        return
      }
      const data = await response.json()
      setConversations(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('获取会话列表失败:', error)
      setConversations([])
    }
  }, [getAuthHeaders, user])

  useEffect(() => {
    if (user) {
      fetchConversations()
    }
  }, [fetchConversations, user])

  const loadConversation = async (id) => {
    try {
      const response = await fetch(`/api/conversations/${id}`, {
        headers: getAuthHeaders()
      })
      const data = await response.json()
      setCurrentConversation(data)
      setMessages(data.messages || [])
    } catch (error) {
      console.error('加载会话失败:', error)
    }
  }

  const createNewConversation = async () => {
    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ title: '新对话' })
      })
      const data = await response.json()
      setConversations([data, ...conversations])
      setCurrentConversation(data)
      setMessages([])
    } catch (error) {
      console.error('创建会话失败:', error)
    }
  }

  const deleteConversation = async (id, e) => {
    e.stopPropagation()
    if (!confirm('确定要删除这个会话吗？')) return
    
    try {
      await fetch(`/api/conversations/${id}`, { 
        method: 'DELETE',
        headers: getAuthHeaders()
      })
      setConversations(conversations.filter(c => c.id !== id))
      if (currentConversation?.id === id) {
        setCurrentConversation(null)
        setMessages([])
      }
    } catch (error) {
      console.error('删除会话失败:', error)
    }
  }

  const startEditTitle = (conv, e) => {
    e.stopPropagation()
    setEditingTitle(conv.id)
    setEditTitleValue(conv.title)
  }

  const saveTitle = async (id) => {
    if (!editTitleValue.trim()) {
      setEditingTitle(null)
      return
    }
    
    try {
      const response = await fetch(`/api/conversations/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ title: editTitleValue.trim() })
      })
      const data = await response.json()
      setConversations(conversations.map(c => c.id === id ? data : c))
      if (currentConversation?.id === id) {
        setCurrentConversation(data)
      }
    } catch (error) {
      console.error('更新标题失败:', error)
    }
    setEditingTitle(null)
  }

  const handleEditKeyDown = (e, id) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      saveTitle(id)
    } else if (e.key === 'Escape') {
      setEditingTitle(null)
    }
  }

  const startEditMessage = (msg) => {
    setEditingMessage(msg.id)
    setEditMessageValue(msg.content)
    setTimeout(() => {
      editMessageRef.current?.focus()
      editMessageRef.current?.select()
    }, 100)
  }

  const saveEditMessage = async (messageId) => {
    if (!editMessageValue.trim()) {
      setEditingMessage(null)
      return
    }
    
    try {
      const response = await fetch(`/api/messages/${messageId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ content: editMessageValue.trim() })
      })
      if (!response.ok) {
        throw new Error('编辑消息失败')
      }
      const updatedMessage = await response.json()
      setMessages(messages.map(msg => msg.id === messageId ? updatedMessage : msg))
    } catch (error) {
      console.error('编辑消息失败:', error)
    }
    setEditingMessage(null)
  }

  const handleMessageEditKeyDown = (e, messageId) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      saveEditMessage(messageId)
    } else if (e.key === 'Escape') {
      setEditingMessage(null)
    }
  }

  const toggleTheme = () => {
    setIsDark(!isDark)
  }

  // Add debounce for input
  const [debouncedInput, setDebouncedInput] = useState('')
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedInput(input)
    }, 300)
    return () => clearTimeout(timer)
  }, [input])

  const [toast, setToast] = useState({ message: '', type: 'info', show: false })

  const showToast = (message, type = 'info') => {
    setToast({ message, type, show: true })
    setTimeout(() => setToast({ ...toast, show: false }), 3000)
  }

  const sendMessage = async (e) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return

    // 前端验证
    if (input.length > 10000) {
      showToast('消息内容不能超过10000字符', 'error')
      return
    }

    const userMessage = { role: 'user', content: input }
    const newMessages = [...messages, userMessage]
    setMessages(newMessages)
    setInput('')
    setIsLoading(true)

    const assistantMessage = { role: 'assistant', content: '' }
    setMessages([...newMessages, assistantMessage])

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          message: input,
          conversation_id: currentConversation?.id || null
        })
      })

      if (!response.ok) {
        throw new Error(`服务器错误: ${response.status}`)
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let conversationId = currentConversation?.id

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value)
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            if (data === '[DONE]') {
              setIsLoading(false)
              fetchConversations()
              break
            }
            try {
              const parsed = JSON.parse(data)
              if (parsed.conversation_id && !conversationId) {
                conversationId = parsed.conversation_id
                loadConversation(conversationId)
              }
              if (parsed.content) {
                assistantMessage.content += parsed.content
                setMessages([...newMessages, { ...assistantMessage }])
              }
              if (parsed.error) {
                assistantMessage.content = `错误: ${parsed.error}`
                setMessages([...newMessages, { ...assistantMessage }])
                setIsLoading(false)
                showToast(parsed.error, 'error')
              }
            } catch (err) {
              // ignore parse errors
            }
          }
        }
      }
    } catch (error) {
      assistantMessage.content = `网络错误: ${error.message}`
      setMessages([...newMessages, { ...assistantMessage }])
      setIsLoading(false)
      showToast(`发送失败: ${error.message}`, 'error')
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(e)
    }
  }

  const formatDate = (dateStr) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diff = now - date
    const days = Math.floor(diff / (1000 * 60 * 60 * 24))
    
    if (days === 0) return '今天'
    if (days === 1) return '昨天'
    if (days < 7) return `${days}天前`
    return date.toLocaleDateString('zh-CN')
  }

  return (
    <div className={`h-screen flex ${isDark ? 'dark' : ''}`}>
      {/* 侧边栏 */}
      <aside 
        className={`flex flex-col transition-all duration-300 ${sidebarOpen ? 'w-64' : 'w-0'}`}
        style={{ backgroundColor: 'var(--bg-secondary)', borderRight: '1px solid var(--border-color)' }}
      >
        {sidebarOpen && (
          <>
            <div className="p-3">
              <button
                onClick={createNewConversation}
                className="w-full py-2.5 px-3 rounded-lg border text-sm font-medium hover:opacity-80 transition flex items-center justify-center gap-2"
                style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-primary)' }}
              >
                <span>+</span> 新建对话
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto">
              {conversations.length === 0 ? (
                <div className="p-4 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
                  暂无会话记录
                </div>
              ) : (
                <div className="px-2">
                  {conversations.map((conv) => (
                    <div
                      key={conv.id}
                      onClick={() => loadConversation(conv.id)}
                      className={`group flex items-center gap-2 p-2.5 rounded-lg cursor-pointer mb-1 transition`}
                      style={{ 
                        backgroundColor: currentConversation?.id === conv.id ? 'rgba(16, 163, 127, 0.1)' : 'transparent'
                      }}
                    >
                      <span className="text-lg">💬</span>
                      {editingTitle === conv.id ? (
                        <input
                          ref={editInputRef}
                          type="text"
                          value={editTitleValue}
                          onChange={(e) => setEditTitleValue(e.target.value)}
                          onBlur={() => saveTitle(conv.id)}
                          onKeyDown={(e) => handleEditKeyDown(e, conv.id)}
                          className="flex-1 text-sm px-1 py-0.5 rounded focus:outline-none focus:ring-1 focus:ring-green-500"
                          style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                        />
                      ) : (
                        <div className="flex-1 min-w-0">
                          <div className="text-sm truncate">{conv.title}</div>
                          <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {formatDate(conv.updated_at)}
                          </div>
                        </div>
                      )}
                      <div className="opacity-0 group-hover:opacity-100 flex gap-1">
                        <button
                          onClick={(e) => startEditTitle(conv, e)}
                          className="p-1 rounded hover:bg-opacity-10"
                          style={{ backgroundColor: 'var(--bg-tertiary)' }}
                          title="重命名"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={(e) => deleteConversation(conv.id, e)}
                          className="p-1 rounded hover:bg-opacity-10"
                          style={{ backgroundColor: 'var(--bg-tertiary)' }}
                          title="删除"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            {/* 用户信息 */}
            <div className="p-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div 
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium"
                    style={{ backgroundColor: '#10a37f' }}
                  >
                    {user?.username?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <div className="text-sm truncate max-w-[120px]">{user?.username}</div>
                </div>
                <button
                  onClick={logout}
                  className="text-sm px-2 py-1 rounded hover:opacity-80"
                  style={{ backgroundColor: 'var(--bg-tertiary)' }}
                >
                  退出
                </button>
              </div>
            </div>
          </>
        )}
      </aside>

      {/* 主内容区 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 头部 */}
        <header 
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-secondary)' }}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-1.5 rounded-md hover:opacity-80 transition"
              style={{ backgroundColor: 'var(--bg-tertiary)' }}
            >
              {sidebarOpen ? '◀' : '▶'}
            </button>
            <h1 className="text-lg font-semibold">
              {currentConversation?.title || 'ChatGPT Clone'}
            </h1>
          </div>
          <button
            onClick={toggleTheme}
            className="px-3 py-1.5 text-sm rounded-md hover:opacity-80 transition"
            style={{ backgroundColor: 'var(--bg-tertiary)' }}
          >
            {isDark ? '☀️ 浅色' : '🌙 深色'}
          </button>
        </header>

        {/* 消息区域 */}
        <main className="flex-1 overflow-y-auto" style={{ backgroundColor: 'var(--bg-primary)' }}>
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center">
                <h2 className="text-2xl font-semibold mb-2">欢迎使用 ChatGPT Clone</h2>
                <p style={{ color: 'var(--text-secondary)' }}>
                  {currentConversation ? '继续对话...' : '选择一个会话或创建新对话开始聊天'}
                </p>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto py-4">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className="py-4 px-4"
                  style={{ backgroundColor: msg.role === 'user' ? 'var(--user-bg)' : 'var(--assistant-bg)' }}
                >
                  <div className="max-w-3xl mx-auto flex gap-4">
                    <div 
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium shrink-0"
                      style={{ backgroundColor: msg.role === 'user' ? '#5436da' : '#10a37f' }}
                    >
                      {msg.role === 'user' ? 'U' : 'AI'}
                    </div>
                    <div className="flex-1 markdown-content overflow-hidden">
                      {msg.role === 'user' ? (
                        editingMessage === msg.id ? (
                          <div>
                            <textarea
                              ref={editMessageRef}
                              value={editMessageValue}
                              onChange={(e) => setEditMessageValue(e.target.value)}
                              onBlur={() => saveEditMessage(msg.id)}
                              onKeyDown={(e) => handleMessageEditKeyDown(e, msg.id)}
                              className="w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-1 focus:ring-green-500"
                              style={{ 
                                backgroundColor: 'var(--bg-primary)', 
                                color: 'var(--text-primary)',
                                borderColor: 'var(--border-color)',
                                minHeight: '100px',
                                resize: 'vertical'
                              }}
                            />
                            <div className="flex gap-2 mt-2">
                              <button
                                onClick={() => saveEditMessage(msg.id)}
                                className="px-3 py-1 text-sm rounded hover:opacity-80 transition"
                                style={{ backgroundColor: '#10a37f', color: 'white' }}
                              >
                                保存
                              </button>
                              <button
                                onClick={() => setEditingMessage(null)}
                                className="px-3 py-1 text-sm rounded hover:opacity-80 transition"
                                style={{ backgroundColor: 'var(--bg-tertiary)' }}
                              >
                                取消
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                            <button
                              onClick={() => startEditMessage(msg)}
                              className="mt-1 text-xs text-gray-500 hover:text-gray-700"
                            >
                              ✏️ 编辑
                            </button>
                          </div>
                        )
                      ) : (
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            code({ node, inline, className, children, ...props }) {
                              const match = /language-(\w+)/.exec(className || '')
                              if (!inline && match) {
                                const codeContent = String(children).replace(/\n$/, '')
                                const copyToClipboard = () => {
                                  navigator.clipboard.writeText(codeContent)
                                    .then(() => {
                                      const button = document.getElementById(`copy-btn-${Date.now()}`)
                                      if (button) {
                                        button.textContent = '✓ 已复制'
                                        setTimeout(() => {
                                          button.textContent = '📋 复制'
                                        }, 2000)
                                      }
                                    })
                                }
                                return (
                                  <div style={{ position: 'relative', margin: '1em 0' }}>
                                    <button
                                      id={`copy-btn-${Date.now()}`}
                                      onClick={copyToClipboard}
                                      style={{
                                        position: 'absolute',
                                        top: '8px',
                                        right: '8px',
                                        padding: '4px 8px',
                                        fontSize: '12px',
                                        backgroundColor: 'rgba(0, 0, 0, 0.5)',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '4px',
                                        cursor: 'pointer',
                                        zIndex: 10
                                      }}
                                    >
                                      📋 复制
                                    </button>
                                    <SyntaxHighlighter
                                      style={oneDark}
                                      language={match[1]}
                                      PreTag="div"
                                      {...props}
                                    >
                                      {codeContent}
                                    </SyntaxHighlighter>
                                  </div>
                                )
                              } else {
                                return (
                                  <code className={className} {...props}>
                                    {children}
                                  </code>
                                )
                              }
                            }
                          }}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {isLoading && messages[messages.length - 1]?.role === 'assistant' && !messages[messages.length - 1]?.content && (
                <div className="py-4 px-4" style={{ backgroundColor: 'var(--assistant-bg)' }}>
                  <div className="max-w-3xl mx-auto flex gap-4">
                    <div 
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium shrink-0"
                      style={{ backgroundColor: '#10a37f' }}
                    >
                      AI
                    </div>
                    <div className="flex items-center">
                      <span className="cursor-blink">▋</span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>
        
        {/* Toast Notification */}
        {toast.show && (
          <div className="fixed bottom-4 right-4 px-4 py-2 rounded-lg shadow-lg transition-all duration-300 transform translate-y-0 opacity-100"
            style={{
              backgroundColor: toast.type === 'error' ? 'rgba(239, 68, 68, 0.9)' : 
                               toast.type === 'success' ? 'rgba(16, 163, 127, 0.9)' : 'rgba(59, 130, 246, 0.9)',
              color: 'white',
              zIndex: 1000
            }}
          >
            {toast.message}
          </div>
        )}

        {/* 输入区域 */}
        <footer 
          className="p-4"
          style={{ backgroundColor: 'var(--bg-primary)', borderTop: '1px solid var(--border-color)' }}
        >
          <form onSubmit={sendMessage} className="max-w-3xl mx-auto">
            <div className="flex gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
                className="flex-1 p-3 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-green-500"
                style={{ 
                  backgroundColor: 'var(--bg-secondary)', 
                  color: 'var(--text-primary)', 
                  border: '1px solid var(--border-color)' 
                }}
                rows="1"
                disabled={isLoading}
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="px-4 py-2 rounded-lg font-medium text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: '#10a37f' }}
              >
                {isLoading ? '生成中...' : '发送'}
              </button>
            </div>
          </form>
        </footer>
      </div>
    </div>
  )
}

function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg-primary)' }}>
        <div className="text-xl">加载中...</div>
      </div>
    )
  }

  return user ? <ChatApp /> : <AuthPage />
}

function AppWithProvider() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  )
}

export default AppWithProvider
