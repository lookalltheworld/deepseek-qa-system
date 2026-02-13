import os
import json
from typing import AsyncGenerator, Optional
from datetime import datetime
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr
from openai import AsyncOpenAI
from dotenv import load_dotenv
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database import init_db, get_db, Conversation, Message, User
from auth import (
    get_password_hash, 
    verify_password, 
    create_access_token,
    get_current_user,
    get_current_user_required
)

load_dotenv()

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield

app = FastAPI(title="ChatGPT Clone API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # 限制为前端地址
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

# 添加请求大小限制
from fastapi.middleware.gzip import GZipMiddleware
app.add_middleware(GZipMiddleware, minimum_size=1000)

# 添加速率限制
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# 增强安全响应头
@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response

client = AsyncOpenAI(
    api_key=os.getenv("DEEPSEEK_API_KEY"),
    base_url=os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
)

class UserRegister(BaseModel):
    email: EmailStr
    username: str
    password: str
    
    def validate_password(self):
        if len(self.password) < 6:
            raise ValueError('密码长度至少为6位')
        if not any(c.isdigit() for c in self.password):
            raise ValueError('密码必须包含至少一个数字')
        if not any(c.isalpha() for c in self.password):
            raise ValueError('密码必须包含至少一个字母')

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: int
    email: str
    username: str
    created_at: datetime
    
    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class ChatRequest(BaseModel):
    message: str
    conversation_id: Optional[int] = None

class ChatResponse(BaseModel):
    content: str
    conversation_id: int

class ConversationCreate(BaseModel):
    title: str = "新对话"

class ConversationUpdate(BaseModel):
    title: str

class MessageResponse(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime
    
    class Config:
        from_attributes = True

class ConversationResponse(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime
    messages: list[MessageResponse] = []
    
    @classmethod
    def from_orm(cls, obj):
        # Convert to dict manually to avoid async lazy loading issues
        data = {
            'id': obj.id,
            'title': obj.title,
            'created_at': obj.created_at,
            'updated_at': obj.updated_at,
            'messages': []  # Don't include messages to avoid lazy loading
        }
        return cls(**data)
    
    class Config:
        from_attributes = True

class ConversationListResponse(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

"""用户注册接口

Args:
    request: 请求对象（用于速率限制）
    data: 注册信息
    db: 数据库会话

Returns:
    TokenResponse: 包含访问令牌和用户信息的响应

Raises:
    HTTPException: 400 - 输入验证失败
    HTTPException: 429 - 请求过于频繁
"""
@app.post("/api/auth/register", response_model=TokenResponse)
@limiter.limit("5/minute")
async def register(request, data: UserRegister, db: AsyncSession = Depends(get_db)):
    # 验证密码强度
    try:
        data.validate_password()
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    # 验证用户名长度
    if len(data.username) < 3 or len(data.username) > 50:
        raise HTTPException(status_code=400, detail="用户名长度必须在3-50个字符之间")
    
    # 检查邮箱是否已存在
    result = await db.execute(select(User).where(User.email == data.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="邮箱已被注册")
    
    # 检查用户名是否已存在
    result = await db.execute(select(User).where(User.username == data.username))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="用户名已被使用")
    
    user = User(
        email=data.email,
        username=data.username,
        password_hash=get_password_hash(data.password)
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    access_token = create_access_token(data={"sub": str(user.id)})
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse.model_validate(user)
    )

@app.post("/api/auth/login", response_model=TokenResponse)
@limiter.limit("10/minute")
async def login(request, data: UserLogin, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="邮箱或密码错误")
    
    access_token = create_access_token(data={"sub": str(user.id)})
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse.model_validate(user)
    )

@app.get("/api/auth/me", response_model=UserResponse)
async def get_me(user: User = Depends(get_current_user_required)):
    return UserResponse.model_validate(user)

@app.post("/api/chat", response_model=ChatResponse)
@limiter.limit("30/minute")
async def chat(
    request_limiter, request: ChatRequest, 
    user: User = Depends(get_current_user_required),
    db: AsyncSession = Depends(get_db)
):
    # 验证消息内容
    if not request.message or not request.message.strip():
        raise HTTPException(status_code=400, detail="消息内容不能为空")
    
    if len(request.message) > 10000:
        raise HTTPException(status_code=400, detail="消息内容不能超过10000字符")
    
    # 验证会话ID
    if request.conversation_id:
        try:
            conversation_id = int(request.conversation_id)
        except (ValueError, TypeError):
            raise HTTPException(status_code=400, detail="无效的会话ID")
        
        result = await db.execute(
            select(Conversation).where(
                Conversation.id == conversation_id,
                Conversation.user_id == user.id
            )
        )
        conversation = result.scalar_one_or_none()
        if not conversation:
            raise HTTPException(status_code=404, detail="会话不存在")
    else:
        conversation = Conversation(
            user_id=user.id,
            title=request.message[:30] if len(request.message) > 30 else request.message
        )
        db.add(conversation)
        await db.commit()
        await db.refresh(conversation)
    
    user_message = Message(
        conversation_id=conversation.id,
        role="user",
        content=request.message
    )
    db.add(user_message)
    await db.commit()
    
    result = await db.execute(
        select(Message).where(Message.conversation_id == conversation.id).order_by(Message.created_at)
    )
    messages = result.scalars().all()
    history = [{"role": m.role, "content": m.content} for m in messages]
    
    messages_for_api = []
    for msg in history:
        messages_for_api.append({"role": msg["role"], "content": msg["content"]})
    
    try:
        response = await client.chat.completions.create(
            model="deepseek-chat",
            messages=messages_for_api,
            temperature=0.7,
        )
        assistant_content = response.choices[0].message.content
        
        assistant_message = Message(
            conversation_id=conversation.id,
            role="assistant",
            content=assistant_content
        )
        db.add(assistant_message)
        await db.commit()
        
        return ChatResponse(content=assistant_content, conversation_id=conversation.id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/chat/stream")
@limiter.limit("30/minute")
async def chat_stream(
    request_limiter, request: ChatRequest, 
    user: User = Depends(get_current_user_required),
    db: AsyncSession = Depends(get_db)
):
    # 验证消息内容
    if not request.message or not request.message.strip():
        async def error_stream():
            yield f"data: {json.dumps({'error': '消息内容不能为空'})}\n\n"
        return StreamingResponse(error_stream(), media_type="text/event-stream")
    
    if len(request.message) > 10000:
        async def error_stream():
            yield f"data: {json.dumps({'error': '消息内容不能超过10000字符'})}\n\n"
        return StreamingResponse(error_stream(), media_type="text/event-stream")
    
    async def stream_with_db():
        # 验证会话ID
        if request.conversation_id:
            try:
                conversation_id = int(request.conversation_id)
            except (ValueError, TypeError):
                yield f"data: {json.dumps({'error': '无效的会话ID'})}\n\n"
                return
            
            result = await db.execute(
                select(Conversation).where(
                    Conversation.id == conversation_id,
                    Conversation.user_id == user.id
                )
            )
            conversation = result.scalar_one_or_none()
            if not conversation:
                yield f"data: {json.dumps({'error': '会话不存在'})}\n\n"
                return
        else:
            conversation = Conversation(
                user_id=user.id,
                title=request.message[:30] if len(request.message) > 30 else request.message
            )
            db.add(conversation)
            await db.commit()
            await db.refresh(conversation)
        
        yield f"data: {json.dumps({'conversation_id': conversation.id})}\n\n"
        
        user_message = Message(
            conversation_id=conversation.id,
            role="user",
            content=request.message
        )
        db.add(user_message)
        await db.commit()
        
        result = await db.execute(
            select(Message).where(Message.conversation_id == conversation.id).order_by(Message.created_at)
        )
        messages = result.scalars().all()
        history = [{"role": m.role, "content": m.content} for m in messages]
        
        messages_for_api = []
        for msg in history:
            messages_for_api.append({"role": msg["role"], "content": msg["content"]})
        
        full_content = ""
        try:
            response = await client.chat.completions.create(
                model="deepseek-chat",
                messages=messages_for_api,
                stream=True,
                temperature=0.7,
            )
            
            async for chunk in response:
                if chunk.choices and chunk.choices[0].delta.content:
                    content = chunk.choices[0].delta.content
                    full_content += content
                    yield f"data: {json.dumps({'content': content})}\n\n"
            
            assistant_message = Message(
                conversation_id=conversation.id,
                role="assistant",
                content=full_content
            )
            db.add(assistant_message)
            await db.commit()
            
            yield "data: [DONE]\n\n"
            
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
    
    return StreamingResponse(
        stream_with_db(),
        media_type="text/event-stream"
    )

@app.get("/api/conversations", response_model=list[ConversationListResponse])
async def list_conversations(
    user: User = Depends(get_current_user_required),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Conversation)
        .where(Conversation.user_id == user.id)
        .order_by(Conversation.updated_at.desc())
    )
    return result.scalars().all()

@app.post("/api/conversations", response_model=ConversationResponse)
async def create_conversation(
    data: ConversationCreate,
    user: User = Depends(get_current_user_required),
    db: AsyncSession = Depends(get_db)
):
    conversation = Conversation(user_id=user.id, title=data.title)
    db.add(conversation)
    await db.commit()
    await db.refresh(conversation)
    
    return {
        "id": conversation.id,
        "title": conversation.title,
        "created_at": conversation.created_at,
        "updated_at": conversation.updated_at,
        "messages": []
    }

@app.get("/api/conversations/{conversation_id}", response_model=ConversationResponse)
async def get_conversation(
    conversation_id: int,
    user: User = Depends(get_current_user_required),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == user.id
        )
    )
    conversation = result.scalar_one_or_none()
    if not conversation:
        raise HTTPException(status_code=404, detail="会话不存在")
    
    # Load messages explicitly
    result = await db.execute(
        select(Message).where(Message.conversation_id == conversation_id)
    )
    messages = result.scalars().all()
    
    # Return dict instead of ORM object to avoid lazy loading
    return {
        "id": conversation.id,
        "title": conversation.title,
        "created_at": conversation.created_at,
        "updated_at": conversation.updated_at,
        "messages": messages
    }

@app.put("/api/conversations/{conversation_id}", response_model=ConversationResponse)
async def update_conversation(
    conversation_id: int, 
    data: ConversationUpdate,
    user: User = Depends(get_current_user_required),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == user.id
        )
    )
    conversation = result.scalar_one_or_none()
    if not conversation:
        raise HTTPException(status_code=404, detail="会话不存在")
    
    conversation.title = data.title
    await db.commit()
    await db.refresh(conversation)
    
    return {
        "id": conversation.id,
        "title": conversation.title,
        "created_at": conversation.created_at,
        "updated_at": conversation.updated_at,
        "messages": []
    }

@app.delete("/api/conversations/{conversation_id}")
async def delete_conversation(
    conversation_id: int,
    user: User = Depends(get_current_user_required),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == user.id
        )
    )
    conversation = result.scalar_one_or_none()
    if not conversation:
        raise HTTPException(status_code=404, detail="会话不存在")
    
    await db.delete(conversation)
    await db.commit()
    return {"status": "deleted"}

class MessageUpdate(BaseModel):
    content: str

@app.put("/api/messages/{message_id}", response_model=MessageResponse)
async def update_message(
    message_id: int,
    data: MessageUpdate,
    user: User = Depends(get_current_user_required),
    db: AsyncSession = Depends(get_db)
):
    # First get the message and check if it belongs to the user
    result = await db.execute(
        select(Message).join(Conversation).where(
            Message.id == message_id,
            Conversation.user_id == user.id
        )
    )
    message = result.scalar_one_or_none()
    if not message:
        raise HTTPException(status_code=404, detail="消息不存在")
    
    # Only allow editing user messages
    if message.role != "user":
        raise HTTPException(status_code=403, detail="只能编辑自己的消息")
    
    message.content = data.content
    await db.commit()
    await db.refresh(message)
    return message

@app.get("/api/health")
async def health():
    return {"status": "ok"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
