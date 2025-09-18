// Function to send SMS using device's native SMS app
export const sendSMS = (phoneNumber: string, message: string): void => {
    // Format phone number (remove non-digits)
    const formattedPhone = phoneNumber.replace(/\D/g, '');
    
    // Create SMS URI
    const smsUri = `sms:${formattedPhone}?body=${encodeURIComponent(message)}`;
    
    // Open native SMS app
    window.location.href = smsUri;
};
