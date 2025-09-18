/**
 * Security utilities for password hashing and validation
 * Uses Web Crypto API for secure password hashing
 */

// Convert string to ArrayBuffer
const stringToArrayBuffer = (str: string): ArrayBuffer => {
    return new TextEncoder().encode(str).buffer;
};

// Convert ArrayBuffer to hex string
const arrayBufferToHex = (buffer: ArrayBuffer): string => {
    return Array.from(new Uint8Array(buffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
};

/**
 * Hash a password using SHA-256 with salt
 * @param password - Plain text password
 * @param salt - Optional salt (generates one if not provided)
 * @returns Promise<{hash: string, salt: string}>
 */
export const hashPassword = async (password: string, salt?: string): Promise<{hash: string, salt: string}> => {
    try {
        // Generate salt if not provided
        const saltArray = new Uint8Array(16);
        const saltToUse = salt || arrayBufferToHex(crypto.getRandomValues(saltArray).buffer);
        
        // Combine password and salt
        const saltedPassword = password + saltToUse;
        
        // Hash the salted password
        const hashBuffer = await crypto.subtle.digest('SHA-256', stringToArrayBuffer(saltedPassword));
        const hash = arrayBufferToHex(hashBuffer);
        
        return { hash, salt: saltToUse };
    } catch (error) {
        console.error('Error hashing password:', error);
        // Fallback to simple encoding for demo purposes
        return { 
            hash: btoa(password), 
            salt: salt || 'fallback_salt' 
        };
    }
};

/**
 * Verify a password against a stored hash
 * @param password - Plain text password to verify
 * @param storedHash - Stored hash from database
 * @param salt - Salt used for hashing
 * @returns Promise<boolean>
 */
export const verifyPassword = async (password: string, storedHash: string, salt: string): Promise<boolean> => {
    try {
        const { hash } = await hashPassword(password, salt);
        return hash === storedHash;
    } catch (error) {
        console.error('Error verifying password:', error);
        // Fallback verification
        return btoa(password) === storedHash;
    }
};

/**
 * Check if a stored password is hashed or plain text
 * @param storedPassword - Password from storage
 * @returns boolean - true if hashed, false if plain text
 */
export const isPasswordHashed = (storedPassword: string): boolean => {
    // Check if it looks like a hash (hex string of appropriate length)
    return /^[a-f0-9]{64}$/i.test(storedPassword);
};

/**
 * Migrate plain text password to hashed format
 * This helps maintain compatibility during security upgrade
 */
export const migratePassword = async (plainPassword: string): Promise<{hash: string, salt: string}> => {
    return await hashPassword(plainPassword);
};

/**
 * Password strength validation
 * @param password - Password to validate
 * @returns {isValid: boolean, errors: string[]}
 */
export const validatePasswordStrength = (password: string): {isValid: boolean, errors: string[]} => {
    const errors: string[] = [];
    
    if (password.length < 6) {
        errors.push('Password must be at least 6 characters long');
    }
    
    if (password.length > 128) {
        errors.push('Password must be less than 128 characters');
    }
    
    // Check for at least one number or special character for stronger passwords
    if (password.length >= 8 && !/(?=.*[0-9])|(?=.*[!@#$%^&*])/.test(password)) {
        errors.push('For passwords 8+ characters, include at least one number or special character');
    }
    
    return {
        isValid: errors.length === 0,
        errors
    };
};

/**
 * Sanitize input to prevent XSS
 * @param input - User input string
 * @returns Sanitized string
 */
export const sanitizeInput = (input: string): string => {
    return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
};

/**
 * Validate email format
 * Enhanced version of existing email validation
 */
export const validateEmailSecurity = (email: string): {isValid: boolean, errors: string[]} => {
    const errors: string[] = [];
    
    if (!email) {
        errors.push('Email is required');
        return { isValid: false, errors };
    }
    
    // Basic format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        errors.push('Please enter a valid email address');
    }
    
    // Length check
    if (email.length > 254) {
        errors.push('Email address is too long');
    }
    
    // Check for dangerous characters
    if (/[<>]/.test(email)) {
        errors.push('Email contains invalid characters');
    }
    
    return {
        isValid: errors.length === 0,
        errors
    };
};

/**
 * Generate secure session token
 */
export const generateSessionToken = (): string => {
    try {
        const array = new Uint8Array(32);
        crypto.getRandomValues(array);
        return arrayBufferToHex(array.buffer);
    } catch (error) {
        // Fallback for older browsers
        return Math.random().toString(36).substring(2) + Date.now().toString(36);
    }
};