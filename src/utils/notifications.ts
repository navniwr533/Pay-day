// Email validation function (enhanced for security)
export const validateEmail = (email: string): boolean => {
    if (!email || email.length > 254) return false;
    
    // Check for dangerous characters that could cause XSS
    if (/[<>]/.test(email)) return false;
    
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
};

// Enhanced phone number validation
export const validatePhoneNumber = (phone: string): boolean => {
    if (!phone) return false;
    
    // Remove spaces, dashes, parentheses for validation
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    
    // Check if it's a valid Indian phone number (10 digits) or international format
    const phoneRegex = /^(\+91|91)?[6-9]\d{9}$/;
    return phoneRegex.test(cleanPhone);
};

interface JobOffer {
    id: string;
    workerId: string;
    clientId: string;
    workerName: string;
    workerEmail: string;
    clientName: string;
    clientEmail: string;
    clientPhone: string;
    companyName: string;
    wage: string;
    status: 'pending' | 'accepted' | 'rejected';
    timestamp: string;
}

interface HireNotification {
    id: string;
    workerName: string;
    workerPhone: string;
    workerEmail?: string;
    clientName: string;
    clientPhone: string;
    timestamp: string;
    read: boolean;
    wage?: string;
}

// Generate bilingual message
export const generateMessage = (workerName: string, clientName: string, wage?: string): string => {
    return `Job Offer / नौकरी का प्रस्ताव\n\nDear ${workerName},\n${clientName} wants to hire you${wage ? ` at Rs. ${wage}/day` : ''}.\n\nप्रिय ${workerName},\n${clientName} आपको काम पर रखना चाहते हैं${wage ? ` Rs. ${wage}/दिन पर` : ''}.`;
};

// Format phone for WhatsApp
export const formatPhoneForWhatsApp = (phone: string): string => {
    // Remove any non-digit characters
    const cleanPhone = phone.replace(/\D/g, '');
    // Add India country code if not present
    return cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
};

// Format phone for calling
export const formatPhoneForCalling = (phone: string): string => {
    // Remove any non-digit characters and add + for international format
    return '+' + phone.replace(/\D/g, '');
};

// Send email using Gmail
export const sendGmailEmail = (to: string, subject: string, body: string): void => {
    const encodedSubject = encodeURIComponent(subject);
    const encodedBody = encodeURIComponent(body);
    window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${encodedSubject}&body=${encodedBody}`, '_blank');
};

// Make a phone call
export const makePhoneCall = (phone: string): void => {
    const formattedPhone = formatPhoneForCalling(phone);
    window.open(`tel:${formattedPhone}`, '_self');
};

// Send WhatsApp message
export const sendWhatsAppMessage = (phone: string, message: string): void => {
    const formattedPhone = formatPhoneForWhatsApp(phone);
    const encodedMessage = encodeURIComponent(message);
    window.open(`whatsapp://send?phone=${formattedPhone}&text=${encodedMessage}`, '_blank');
};

// Send SMS message
export const sendSMS = (phone: string, message: string): void => {
    const formattedPhone = phone.replace(/\D/g, '');
    const encodedMessage = encodeURIComponent(message);
    window.location.href = `sms:${formattedPhone}?body=${encodedMessage}`;
};

// Send hire notification
export const sendHireNotification = async (
    workerName: string,
    workerPhone: string,
    workerEmail: string | undefined,
    clientName: string,
    clientPhone: string,
    wage: string
): Promise<{ success: boolean; message?: string }> => {
    try {
        const notification = {
            id: Date.now().toString(),
            type: 'hire',
            title: 'New Job Offer',
            message: `You have received a job offer from ${clientName} with a daily wage of ₹${wage}`,
            time: new Date().toISOString(),
            status: 'pending',
            wage: wage,
            clientName: clientName,
            clientPhone: clientPhone
        };

        // Save to localStorage
        const existingNotifications = JSON.parse(localStorage.getItem('workerNotifications') || '[]');
        localStorage.setItem('workerNotifications', JSON.stringify([...existingNotifications, notification]));

        // Send WhatsApp message
        const whatsappMessage = `*New Job Offer*\n\nYou have received a job offer from ${clientName}.\nDaily Wage: ₹${wage}\n\nTo accept this offer, please click the link below:\nhttps://your-app-url.com/accept-offer/${notification.id}`;
        const whatsappUrl = `https://wa.me/${workerPhone}?text=${encodeURIComponent(whatsappMessage)}`;
        window.open(whatsappUrl, '_blank');

        // Send email if available
        if (workerEmail && validateEmail(workerEmail)) {
            const emailSubject = `Job Offer from ${clientName}`;
            const emailBody = `Dear ${workerName},

You have received a job offer from ${clientName}.

Offer Details:
- Daily Wage: ₹${wage}
- Client Contact: ${clientPhone}

To accept this offer, please click the link below:
https://your-app-url.com/accept-offer/${notification.id}

Best regards,
Pay-Day Team`;

            sendGmailEmail(workerEmail, emailSubject, emailBody);
        }

        return { success: true };
    } catch (error) {
        console.error('Error sending hire notification:', error);
        return { success: false, message: 'Failed to send notification' };
    }
};

// Get unread notifications for a worker
export const getWorkerNotifications = (workerPhone: string): HireNotification[] => {
    const notifications = JSON.parse(localStorage.getItem('notifications') || '[]');
    return notifications.filter((n: HireNotification) => n.workerPhone === workerPhone);
};

// Mark notification as read
export const markNotificationAsRead = (notificationId: string): void => {
    const notifications = JSON.parse(localStorage.getItem('notifications') || '[]');
    const updatedNotifications = notifications.map((n: HireNotification) => 
        n.id === notificationId ? { ...n, read: true } : n
    );
    localStorage.setItem('notifications', JSON.stringify(updatedNotifications));
};

// Create job offer
export const createJobOffer = (
    workerId: string,
    workerName: string,
    workerEmail: string,
    clientId: string,
    clientName: string,
    clientEmail: string,
    clientPhone: string,
    companyName: string,
    wage: string
): JobOffer => {
    const offer: JobOffer = {
        id: Date.now().toString(),
        workerId,
        clientId,
        workerName,
        workerEmail,
        clientName,
        clientEmail,
        clientPhone,
        companyName,
        wage,
        status: 'pending',
        timestamp: new Date().toISOString()
    };

    // Store offer in localStorage
    const offers = getJobOffers();
    offers.push(offer);
    localStorage.setItem('jobOffers', JSON.stringify(offers));

    return offer;
};

// Get all job offers
export const getJobOffers = (): JobOffer[] => {
    return JSON.parse(localStorage.getItem('jobOffers') || '[]');
};

// Accept job offer
export const acceptJobOffer = async (
    notificationId: string,
    workerName: string,
    workerPhone: string,
    _clientName: string, // Prefixed with underscore to indicate intentionally unused
    clientPhone: string,
    wage: string
): Promise<{ success: boolean; message?: string }> => {
    try {
        // Update notification status
        const existingNotifications = JSON.parse(localStorage.getItem('workerNotifications') || '[]');
        const updatedNotifications = existingNotifications.map((n: any) => 
            n.id === notificationId ? { ...n, status: 'accepted' } : n
        );
        localStorage.setItem('workerNotifications', JSON.stringify(updatedNotifications));

        // Create client notification
        const clientNotification = {
            id: Date.now().toString(),
            type: 'acceptance',
            title: 'Job Offer Accepted',
            message: `${workerName} has accepted your job offer with a daily wage of ₹${wage}`,
            time: new Date().toISOString(),
            workerName: workerName,
            workerPhone: workerPhone
        };

        // Save client notification
        const existingClientNotifications = JSON.parse(localStorage.getItem('clientNotifications') || '[]');
        localStorage.setItem('clientNotifications', JSON.stringify([...existingClientNotifications, clientNotification]));

        // Send WhatsApp message to client
        const whatsappMessage = `*Job Offer Accepted*\n\n${workerName} has accepted your job offer.\nDaily Wage: ₹${wage}\n\nWorker Contact: ${workerPhone}`;
        const whatsappUrl = `https://wa.me/${clientPhone}?text=${encodeURIComponent(whatsappMessage)}`;
        window.open(whatsappUrl, '_blank');

        return { success: true };
    } catch (error) {
        console.error('Error accepting job offer:', error);
        return { success: false, message: 'Failed to process acceptance' };
    }
};

// Get job offers for worker
export const getWorkerJobOffers = (workerId: string): JobOffer[] => {
    const offers = getJobOffers();
    return offers.filter(offer => offer.workerId === workerId);
};

// Get job offers for client
export const getClientJobOffers = (clientId: string): JobOffer[] => {
    const offers = getJobOffers();
    return offers.filter(offer => offer.clientId === clientId);
};
