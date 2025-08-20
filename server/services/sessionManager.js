const { v4: uuidv4 } = require('uuid');

/**
 * SessionManager handles voice chat sessions
 * Manages session lifecycle, state, and cleanup
 */
class SessionManager {
  constructor() {
    this.sessions = new Map();
    this.cleanupInterval = 5 * 60 * 1000; // 5 minutes
    this.sessionTimeout = 30 * 60 * 1000; // 30 minutes
    
    // Start cleanup timer
    this.startCleanupTimer();
  }
  
  /**
   * Create a new session
   * @returns {string} sessionId
   */
  createSession() {
    const sessionId = uuidv4();
    const session = {
      id: sessionId,
      status: 'created',
      createdAt: new Date(),
      lastActivity: new Date(),
      metadata: {}
    };
    
    this.sessions.set(sessionId, session);
    console.log(`Session created: ${sessionId}`);
    
    return sessionId;
  }
  
  /**
   * Get session by ID
   * @param {string} sessionId 
   * @returns {Object|null} session
   */
  getSession(sessionId) {
    return this.sessions.get(sessionId) || null;
  }
  
  /**
   * Update session data
   * @param {string} sessionId 
   * @param {Object} updates 
   * @returns {boolean} success
   */
  updateSession(sessionId, updates) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }
    
    Object.assign(session, updates);
    session.lastActivity = new Date();
    
    console.log(`Session updated: ${sessionId}`, updates);
    return true;
  }
  
  /**
   * Delete session
   * @param {string} sessionId 
   * @returns {boolean} success
   */
  deleteSession(sessionId) {
    const deleted = this.sessions.delete(sessionId);
    if (deleted) {
      console.log(`Session deleted: ${sessionId}`);
    }
    return deleted;
  }
  
  /**
   * Get all active sessions
   * @returns {Array} sessions
   */
  getActiveSessions() {
    return Array.from(this.sessions.values()).filter(
      session => session.status === 'connected' || session.status === 'created'
    );
  }
  
  /**
   * Get session statistics
   * @returns {Object} stats
   */
  getStats() {
    const sessions = Array.from(this.sessions.values());
    const now = new Date();
    
    return {
      total: sessions.length,
      active: sessions.filter(s => s.status === 'connected').length,
      created: sessions.filter(s => s.status === 'created').length,
      disconnected: sessions.filter(s => s.status === 'disconnected').length,
      avgDuration: this.calculateAverageDuration(sessions),
      oldestSession: sessions.length > 0 ? Math.min(...sessions.map(s => s.createdAt)) : null
    };
  }
  
  /**
   * Calculate average session duration
   * @param {Array} sessions 
   * @returns {number} duration in milliseconds
   */
  calculateAverageDuration(sessions) {
    if (sessions.length === 0) return 0;
    
    const now = new Date();
    const durations = sessions.map(session => {
      const endTime = session.status === 'disconnected' ? session.lastActivity : now;
      return endTime - session.createdAt;
    });
    
    return durations.reduce((sum, duration) => sum + duration, 0) / durations.length;
  }
  
  /**
   * Start automatic cleanup of expired sessions
   */
  startCleanupTimer() {
    setInterval(() => {
      this.cleanupExpiredSessions();
    }, this.cleanupInterval);
    
    console.log('Session cleanup timer started');
  }
  
  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions() {
    const now = new Date();
    const expiredSessions = [];
    
    for (const [sessionId, session] of this.sessions) {
      const timeSinceLastActivity = now - session.lastActivity;
      
      if (timeSinceLastActivity > this.sessionTimeout) {
        expiredSessions.push(sessionId);
      }
    }
    
    expiredSessions.forEach(sessionId => {
      this.deleteSession(sessionId);
    });
    
    if (expiredSessions.length > 0) {
      console.log(`Cleaned up ${expiredSessions.length} expired sessions`);
    }
  }
  
  /**
   * Graceful shutdown - cleanup all sessions
   */
  shutdown() {
    console.log('SessionManager shutting down...');
    this.sessions.clear();
  }
}

module.exports = { SessionManager };
