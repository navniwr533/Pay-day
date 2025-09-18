import { 
    calculateWorkerScore, 
    updateWorkerHistory, 
    getAdjustedPayRate, 
    shouldNotifyWorker,
    generateWorkerNotification
} from './jobDistribution';

describe('Job Distribution System', () => {
    // Test worker data
    const baseWorker = {
        id: 'worker1',
        rating: 4.5,
        workDaysThisWeek: 0,
        recentWorkHistory: [0, 0, 0, 0],
        basePayRate: 200,
        isActive: true
    };

    const testJob = {
        id: 'job1',
        requiredSkills: ['skill1', 'skill2'],
        budget: 1000
    };

    test('Worker Score Calculation', () => {
        // Test worker with 0 days
        const worker0Days = { ...baseWorker, workDaysThisWeek: 0 };
        const score0Days = calculateWorkerScore(worker0Days, testJob);
        expect(score0Days).toBeGreaterThan(80); // Should be high due to bonus

        // Test worker with 4 days
        const worker4Days = { ...baseWorker, workDaysThisWeek: 4 };
        const score4Days = calculateWorkerScore(worker4Days, testJob);
        expect(score4Days).toBeLessThan(80); // Should be lower due to penalty
    });

    test('Pay Rate Adjustment', () => {
        // Test worker with less than 4 days
        const worker2Days = { ...baseWorker, workDaysThisWeek: 2 };
        const payRate2Days = getAdjustedPayRate(worker2Days, worker2Days.basePayRate);
        expect(payRate2Days).toBe(230); // 15% increase

        // Test worker with 4+ days
        const worker5Days = { ...baseWorker, workDaysThisWeek: 5 };
        const payRate5Days = getAdjustedPayRate(worker5Days, worker5Days.basePayRate);
        expect(payRate5Days).toBe(170); // 15% decrease
    });

    test('Worker History Update', () => {
        // Test updating work history
        const updatedWorker = updateWorkerHistory(baseWorker, true);
        expect(updatedWorker.workDaysThisWeek).toBe(1);
        expect(updatedWorker.recentWorkHistory[3]).toBe(1);

        // Test reset on Monday
        const mondayWorker = { ...baseWorker, workDaysThisWeek: 4 };
        const mockDate = new Date('2024-03-18'); // Monday
        const originalDate = global.Date;
        global.Date = class extends Date {
            constructor() {
                super();
                return mockDate;
            }
        } as any;

        const resetWorker = updateWorkerHistory(mondayWorker, false);
        expect(resetWorker.workDaysThisWeek).toBe(0);
        expect(resetWorker.isActive).toBe(true);

        global.Date = originalDate;
    });

    test('Worker Notifications', () => {
        // Test notification when reaching 4 days
        const worker4Days = { ...baseWorker, workDaysThisWeek: 4 };
        expect(shouldNotifyWorker(worker4Days)).toBe(true);
        expect(generateWorkerNotification(worker4Days)).toContain('reached 4 work days');

        // Test notification when week resets
        const workerReset = { 
            ...baseWorker, 
            workDaysThisWeek: 0,
            recentWorkHistory: [4, 0, 0, 0]
        };
        expect(shouldNotifyWorker(workerReset)).toBe(true);
        expect(generateWorkerNotification(workerReset)).toContain('work week has reset');
    });
}); 