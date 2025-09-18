// Job Distribution Utility
interface Worker {
    id: string;
    rating: number;
    workDaysThisWeek: number;
    recentWorkHistory: number[]; // Array of work days in last 4 weeks
    basePayRate: number;
    isActive: boolean;
}

interface Job {
    id: string;
    requiredSkills: string[];
    budget: number;
}

// Calculate worker score for job distribution
export const calculateWorkerScore = (worker: Worker, job: Job): number => {
    // Base score from rating (0-5 scale)
    let score = worker.rating * 20; // Convert to 0-100 scale

    // Adjust score based on work days this week
    if (worker.workDaysThisWeek < 4) {
        // Increase score for workers with less than 4 days
        score += (4 - worker.workDaysThisWeek) * 15; // Increased weight
    } else {
        // Decrease score for workers with 4 or more days
        score -= (worker.workDaysThisWeek - 3) * 20; // Increased penalty
    }

    // Consider recent work history (last 4 weeks)
    const averageWorkDays = worker.recentWorkHistory.reduce((a, b) => a + b, 0) / worker.recentWorkHistory.length;
    if (averageWorkDays < 4) {
        score += 10; // Increased bonus
    }

    // Adjust for pay rate (workers with lower pay get slightly higher score)
    const payAdjustment = (100 - (worker.basePayRate / job.budget * 100)) * 0.2;
    score += payAdjustment;

    return Math.max(0, Math.min(100, score)); // Ensure score is between 0-100
};

// Get adjusted pay rate based on work days
export const getAdjustedPayRate = (worker: Worker, basePay: number): number => {
    let adjustedPay = basePay;
    
    // Increase pay for workers with less than 4 days
    if (worker.workDaysThisWeek < 4) {
        adjustedPay *= 1.15; // 15% increase
    }
    // Decrease pay for workers with 4 or more days
    else if (worker.workDaysThisWeek >= 4) {
        adjustedPay *= 0.85; // 15% decrease
    }

    return adjustedPay;
};

// Check if worker should be notified about status change
export const shouldNotifyWorker = (worker: Worker): boolean => {
    // Notify when worker reaches 4 days
    if (worker.workDaysThisWeek === 4) {
        return true;
    }
    // Notify when worker's pay rate will increase again
    if (worker.workDaysThisWeek >= 4 && worker.recentWorkHistory[0] === 4) {
        return true;
    }
    return false;
};

// Generate notification message based on worker status
export const generateWorkerNotification = (worker: Worker): string => {
    if (worker.workDaysThisWeek === 4) {
        return "You've reached 4 work days this week. Your pay rate will be adjusted accordingly.";
    }
    if (worker.workDaysThisWeek >= 4 && worker.recentWorkHistory[0] === 4) {
        return "Your work week has reset! You can now work again with increased pay rate.";
    }
    return "";
};

// Update worker's work history and status
export const updateWorkerHistory = (worker: Worker, workedToday: boolean): Worker => {
    const today = new Date().getDay(); // 0-6, where 0 is Sunday
    
    // Reset work days if it's Monday (start of week)
    if (today === 1) {
        worker.workDaysThisWeek = 0;
        worker.isActive = true;
    }

    if (workedToday) {
        worker.workDaysThisWeek += 1;
        // Update recent work history (rolling 4 weeks)
        worker.recentWorkHistory = [
            ...worker.recentWorkHistory.slice(1),
            worker.workDaysThisWeek
        ];
    }

    // Check if worker should be notified
    if (shouldNotifyWorker(worker)) {
        const notification = generateWorkerNotification(worker);
        // Here you would typically send this notification to the worker
        console.log(`Notification for worker ${worker.id}: ${notification}`);
    }

    return worker;
};

// Check if worker should be temporarily deactivated
export const shouldDeactivateWorker = (worker: Worker): boolean => {
    return worker.workDaysThisWeek >= 4;
}; 