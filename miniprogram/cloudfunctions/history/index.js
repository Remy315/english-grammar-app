// 云函数入口文件
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()

// 云数据库集合名称
const COLLECTION_NAME = 'history'

// ====== 云函数入口 ======

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const { action, userId, type, original, result, metadata, recordId, limit, offset } = event

  // 如果没有传入 userId，使用 openid
  const finalUserId = userId || wxContext.OPENID

  switch (action) {
    case 'add':
      return await addHistory(finalUserId, type, original, result, metadata)
    
    case 'get':
      return await getHistory(finalUserId, limit, offset)
    
    case 'getOne':
      return await getOneRecord(finalUserId, recordId)
    
    case 'delete':
      return await deleteRecord(finalUserId, recordId)
    
    case 'clear':
      return await clearAllHistory(finalUserId)
    
    default:
      return { error: '未知操作', supportedActions: ['add', 'get', 'getOne', 'delete', 'clear'] }
  }
}

/**
 * 添加历史记录
 */
async function addHistory(userId, type, original, result, metadata) {
  try {
    const record = {
      _id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      user_id: userId,
      type: type || 'translate',
      original,
      result,
      metadata: metadata || {},
      created_at: new Date(),
      created_at_timestamp: Date.now(),
    }

    const res = await db.collection(COLLECTION_NAME).add({
      data: record,
    })

    console.log('History added:', res._id)

    return {
      success: true,
      record: {
        ...record,
        id: record._id,
        createdAt: record.created_at,
      },
    }
  } catch (error) {
    console.error('Add history error:', error)
    return { error: '添加历史记录失败', message: error.message }
  }
}

/**
 * 获取用户历史记录（分页）
 */
async function getHistory(userId, limit = 50, offset = 0) {
  try {
    // 先查询总数
    const countResult = await db.collection(COLLECTION_NAME)
      .where({ user_id: userId })
      .count()
    
    // 查询记录（分页）
    const recordsResult = await db.collection(COLLECTION_NAME)
      .where({ user_id: userId })
      .orderBy('created_at_timestamp', 'desc')
      .skip(offset)
      .limit(limit)
      .get()

    const records = (recordsResult.data || []).map(r => ({
      id: r._id,
      userId: r.user_id,
      type: r.type,
      original: r.original,
      result: r.result,
      metadata: r.metadata,
      createdAt: r.created_at,
      createdAtTimestamp: r.created_at_timestamp,
    }))

    return {
      records,
      total: countResult.total,
      limit,
      offset,
    }
  } catch (error) {
    console.error('Get history error:', error)
    return { error: '获取历史记录失败', message: error.message }
  }
}

/**
 * 获取单条历史记录
 */
async function getOneRecord(userId, recordId) {
  try {
    const result = await db.collection(COLLECTION_NAME)
      .doc(recordId)
      .get()

    const record = result.data

    if (!record || record.user_id !== userId) {
      return { error: '记录不存在' }
    }

    return {
      record: {
        id: record._id,
        userId: record.user_id,
        type: record.type,
        original: record.original,
        result: record.result,
        metadata: record.metadata,
        createdAt: record.created_at,
      },
    }
  } catch (error) {
    console.error('Get record error:', error)
    return { error: '获取记录失败', message: error.message }
  }
}

/**
 * 删除单条历史记录
 */
async function deleteRecord(userId, recordId) {
  try {
    // 先检查记录是否存在且属于该用户
    const result = await db.collection(COLLECTION_NAME)
      .doc(recordId)
      .get()

    const record = result.data

    if (!record || record.user_id !== userId) {
      return { error: '记录不存在' }
    }

    await db.collection(COLLECTION_NAME)
      .doc(recordId)
      .remove()

    return { success: true, message: 'Record deleted' }
  } catch (error) {
    console.error('Delete history error:', error)
    return { error: '删除记录失败', message: error.message }
  }
}

/**
 * 清空用户所有历史记录
 */
async function clearAllHistory(userId) {
  try {
    // 注意：云数据库一次最多删除20条，需要批量删除或使用服务端 SDK
    // 这里使用循环删除的方式
    
    const MAX_DELETE_BATCH = 20
    let hasMore = true
    let totalDeleted = 0

    while (hasMore) {
      // 查询一批记录
      const recordsResult = await db.collection(COLLECTION_NAME)
        .where({ user_id: userId })
        .limit(MAX_DELETE_BATCH)
        .field({ _id: true })
        .get()

      const records = recordsResult.data
      
      if (records.length === 0) {
        hasMore = false
        break
      }

      // 删除这批记录
      for (const record of records) {
        try {
          await db.collection(COLLECTION_NAME)
            .doc(record._id)
            .remove()
          totalDeleted++
        } catch (e) {
          console.warn(`Failed to delete record ${record._id}:`, e)
        }
      }

      // 如果返回的记录少于批次大小，说明已经删完了
      if (records.length < MAX_DELETE_BATCH) {
        hasMore = false
      }
    }

    console.log(`Cleared ${totalDeleted} history records for user ${userId}`)

    return { 
      success: true, 
      message: `History cleared (${totalDeleted} records deleted)` 
    }
  } catch (error) {
    console.error('Clear history error:', error)
    return { error: '清空历史记录失败', message: error.message }
  }
}
