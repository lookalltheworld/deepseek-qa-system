# ChatGPT Clone

一个功能完整的 ChatGPT 克隆项目，支持用户认证、多轮对话、代码块复制、主题切换等功能。

## 功能特性

### 🚀 核心功能
- **用户认证**：注册、登录、JWT 认证
- **多轮对话**：创建、编辑、删除会话
- **智能回复**：使用 DeepSeek API 生成回复
- **实时流输出**：流式输出 AI 回复，提升用户体验

### 🎨 用户体验
- **主题切换**：浅色/深色模式，支持系统主题偏好
- **代码块复制**：一键复制代码，支持复制成功反馈
- **消息编辑**：编辑用户消息，修正输入错误
- **响应式设计**：适配不同屏幕尺寸

### 🔒 安全特性
- **密码加密**：使用 bcrypt 加密存储密码
- **JWT 认证**：安全的令牌认证机制
- **速率限制**：防止 API 滥用
- **CORS 保护**：限制跨域请求

### 📁 项目结构

```
./
├── backend/        # 后端服务（FastAPI）
│   ├── main.py     # 主应用入口
│   ├── database.py # 数据库模型
│   ├── auth.py     # 认证模块
│   └── requirements.txt
├── frontend/       # 前端应用（React + Vite）
│   ├── src/
│   │   ├── App.jsx # 主应用组件
│   │   └── index.css
│   └── package.json
├── docker-compose.yml # Docker 部署配置
└── .env.example    # 环境变量示例
```

## 快速开始

### 环境要求
- Python 3.9+
- Node.js 16+
- Docker (可选，用于容器化部署)

### 本地开发

#### 1. 配置环境变量

复制环境变量示例文件并填写配置：

```bash
# 根目录
cp .env.example .env

# 后端
cp backend/.env.example backend/.env
```

编辑 `.env` 文件，填写 DeepSeek API Key：

```
DEEPSEEK_API_KEY=your-deepseek-api-key-here
```

#### 2. 启动后端服务

```bash
# 进入后端目录
cd backend

# 安装依赖
pip install -r requirements.txt

# 启动服务
python main.py
```

后端服务将运行在 http://localhost:8000

#### 3. 启动前端服务

```bash
# 进入前端目录
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

前端服务将运行在 http://localhost:3000

### Docker 部署

使用 Docker Compose 一键部署：

```bash
# 在项目根目录执行
docker-compose up --build
```

服务将通过以下地址访问：
- 前端：http://localhost:3000
- 后端：http://localhost:8000
- API 文档：http://localhost:8000/docs

## API 接口

### 认证相关
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/me` - 获取当前用户信息

### 对话相关
- `GET /api/conversations` - 获取会话列表
- `POST /api/conversations` - 创建新会话
- `GET /api/conversations/{id}` - 获取会话详情
- `PUT /api/conversations/{id}` - 更新会话标题
- `DELETE /api/conversations/{id}` - 删除会话

### 消息相关
- `POST /api/chat` - 发送消息（非流式）
- `POST /api/chat/stream` - 发送消息（流式）
- `PUT /api/messages/{id}` - 编辑消息

## 技术栈

### 后端
- **FastAPI**：高性能异步 Web 框架
- **SQLAlchemy**：ORM 数据库工具
- **SQLite**：轻量级数据库
- **JWT**：JSON Web Token 认证
- **DeepSeek API**：智能回复生成

### 前端
- **React**：现代前端框架
- **Vite**：快速构建工具
- **ReactMarkdown**：Markdown 渲染
- **react-syntax-highlighter**：代码高亮

## 安全注意事项

1. **API Key 保护**：不要将 DeepSeek API Key 提交到版本控制系统
2. **JWT Secret**：生产环境中必须修改 `SECRET_KEY`
3. **速率限制**：已实现基本速率限制，防止 API 滥用
4. **密码安全**：使用 bcrypt 加密存储密码

## 开发指南

### 代码规范
- 后端：遵循 PEP 8 代码风格
- 前端：使用 ES6+ 语法，遵循 React 最佳实践

### 测试
- 运行 `python -m pytest` 进行后端测试
- 运行 `npm test` 进行前端测试

### 部署
- 生产环境建议使用 Docker 部署
- 配置反向代理（如 Nginx）提供 HTTPS
- 设置适当的环境变量

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！

## 联系方式

如有问题，请通过以下方式联系：
- GitHub Issues
- Email: your-email@example.com

---

**享受使用 ChatGPT Clone！** 🎉