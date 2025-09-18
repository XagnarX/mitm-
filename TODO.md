# mitm++ 项目开发进度

## 项目概述
基于 mitmproxy 的流量拦截和分析系统，支持数据去重存储和Web界面展示。

## 技术栈
- **后端**: Python + mitmproxy + FastAPI + SQLAlchemy + MySQL
- **前端**: React + Ant Design
- **数据库**: MySQL

## 核心特性
- HTTP/HTTPS 流量拦截和存储
- 基于请求结构的智能去重 (hash header keys + body keys + query keys)
- Response 覆盖更新机制
- Web API 查询接口
- 前端数据展示和筛选

---

## 开发任务清单

### ✅ 已完成
- [x] **设计数据库表结构** - API endpoints, requests, responses
  - api_endpoints: uri + method 唯一键
  - requests: request_hash 去重，存储结构化数据
  - responses: 一对一映射到 requests
- [x] **设计API服务架构** - 与mitmproxy同时启动
  - 多线程启动架构
  - API接口设计 (支持hash筛选)

### 🔄 进行中
- [ ] **实现request结构hash算法** - hash header keys, body keys, query keys
  - 提取并排序 header keys
  - 提取并排序 body keys (JSON/Form)
  - 提取并排序 query parameter keys
  - SHA256 hash 生成

### ⏳ 待处理
- [ ] **实现response覆盖更新机制**
  - 检测 request_hash 是否已存在
  - 如存在，更新对应 response
  - 如不存在，创建新记录

- [ ] **创建mitmproxy插件架构**
  - 流量拦截插件
  - 数据库连接和操作
  - 异常处理和日志

- [ ] **实现数据查询API接口** - endpoints, requests, responses查询
  - FastAPI 路由设计
  - SQLAlchemy ORM 查询
  - 分页和筛选功能

- [ ] **实现前端数据展示界面** - React + Ant Design
  - Table 组件展示数据
  - Search 和筛选功能
  - Modal/Drawer 详情展示

---

## API 接口设计

```
GET /api/endpoints                                      # 获取所有API端点
GET /api/endpoints/{endpoint_id}/requests               # 获取端点的请求列表
GET /api/requests?hash={request_hash}                   # 根据hash筛选请求
GET /api/requests/{request_id}/response                 # 获取请求的响应
GET /api/responses?request_hash={hash}                  # 通过hash直接获取响应
GET /api/stats/endpoints                                # 端点统计
```

---

## 数据库结构

```sql
api_endpoints: id, uri, method, created_at, updated_at
requests: id, endpoint_id, request_hash, headers, body, query_params, created_at
responses: request_id(PK), status_code, headers, body, response_time_ms, updated_at
```

---

## 下一步计划
1. 实现 request 结构 hash 算法
2. 完成 mitmproxy 插件开发
3. 搭建 FastAPI 服务
4. 开发 React 前端界面

---

**更新时间**: 2025-09-18
**负责人**: agnarsong