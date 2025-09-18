import { TestWorker } from '../types';

// Types
export interface MLResult {
    accuracy: number;
    precision: number;
    recall: number;
    f1: number;
    rocAuc: number;
    featureImportance: { feature: string; importance: number }[];
    confusionMatrix: number[][];
    rocCurve: { fpr: number; tpr: number; threshold: number }[];
    conclusions: {
        workDistribution: {
            status: string;
            message: string;
            recommendation: string;
        };
        payAdjustment: {
            status: string;
            message: string;
            recommendation: string;
        };
        overallEfficiency: {
            score: number;
            message: string;
            recommendation: string;
        };
        performanceInsights: {
            avgRating: string;
            highPerformers: number;
            lowPerformers: number;
            message: string;
        };
    };
}

export interface MLModel {
    predict: (features: number[][]) => number[];
    predictProba?: (features: number[][]) => number[][];
    getFeatureImportance?: () => number[];
}

// Utility functions
const calculateMetrics = (yTrue: number[], yPred: number[]) => {
    let tp = 0, tn = 0, fp = 0, fn = 0;
    
    for (let i = 0; i < yTrue.length; i++) {
        if (yTrue[i] === 1 && yPred[i] === 1) tp++;
        if (yTrue[i] === 0 && yPred[i] === 0) tn++;
        if (yTrue[i] === 0 && yPred[i] === 1) fp++;
        if (yTrue[i] === 1 && yPred[i] === 0) fn++;
    }
    
    // Handle edge cases to prevent NaN
    const accuracy = (tp + tn + fp + fn) > 0 ? (tp + tn) / (tp + tn + fp + fn) : 0;
    const precision = (tp + fp) > 0 ? tp / (tp + fp) : 0;
    const recall = (tp + fn) > 0 ? tp / (tp + fn) : 0;
    const f1 = (precision + recall) > 0 ? 2 * (precision * recall) / (precision + recall) : 0;
    
    return { accuracy, precision, recall, f1, tp, tn, fp, fn };
};

const calculateROCCurve = (yTrue: number[], yScore: number[]) => {
    const thresholds = [...new Set(yScore)].sort((a, b) => b - a);
    const rocPoints = [];

    for (const threshold of thresholds) {
        const yPred = yScore.map(score => score >= threshold ? 1 : 0);
        const { tp, tn, fp, fn } = calculateMetrics(yTrue, yPred);
        
        const tpr = tp / (tp + fn);
        const fpr = fp / (fp + tn);

        rocPoints.push({ fpr, tpr, threshold });
    }

    return rocPoints;
};

const calculateROCAUC = (rocCurve: { fpr: number; tpr: number }[]) => {
    let auc = 0;
    for (let i = 1; i < rocCurve.length; i++) {
        auc += (rocCurve[i].fpr - rocCurve[i-1].fpr) * 
               (rocCurve[i].tpr + rocCurve[i-1].tpr) / 2;
    }
    return auc;
};

// Decision Tree Implementation
class DecisionTree implements MLModel {
    private root: any;
    private maxDepth: number;
    private minSamplesSplit: number;
    private featureNames: string[];

    constructor(maxDepth: number = 5, minSamplesSplit: number = 2, featureNames: string[] = []) {
        this.maxDepth = maxDepth;
        this.minSamplesSplit = minSamplesSplit;
        this.featureNames = featureNames;
    }

    private calculateGini(y: number[]): number {
        const unique = [...new Set(y)];
        let gini = 1;
        for (const val of unique) {
            const p = y.filter(v => v === val).length / y.length;
            gini -= p * p;
        }
        return gini;
    }

    private findBestSplit(X: number[][], y: number[]) {
        let bestGini = Infinity;
        let bestFeature = 0;
        let bestThreshold = 0;
        
        for (let feature = 0; feature < X[0].length; feature++) {
            const values = [...new Set(X.map(x => x[feature]))];
            for (const threshold of values) {
                const leftIndices = X.map((x, i) => x[feature] <= threshold ? i : -1).filter(i => i !== -1);
                const rightIndices = X.map((x, i) => x[feature] > threshold ? i : -1).filter(i => i !== -1);
                
                const leftY = leftIndices.map(i => y[i]);
                const rightY = rightIndices.map(i => y[i]);
                
                const gini = (leftY.length * this.calculateGini(leftY) + 
                             rightY.length * this.calculateGini(rightY)) / y.length;
                
                if (gini < bestGini) {
                    bestGini = gini;
                    bestFeature = feature;
                    bestThreshold = threshold;
                }
            }
        }
        
        return { feature: bestFeature, threshold: bestThreshold };
    }

    private buildTree(X: number[][], y: number[], depth: number = 0): any {
        if (depth >= this.maxDepth || y.length < this.minSamplesSplit || new Set(y).size === 1) {
            return { prediction: y.reduce((a, b) => a + b) / y.length };
        }
        
        const { feature, threshold } = this.findBestSplit(X, y);
        const leftIndices = X.map((x, i) => x[feature] <= threshold ? i : -1).filter(i => i !== -1);
        const rightIndices = X.map((x, i) => x[feature] > threshold ? i : -1).filter(i => i !== -1);
        
        const leftX = leftIndices.map(i => X[i]);
        const leftY = leftIndices.map(i => y[i]);
        const rightX = rightIndices.map(i => X[i]);
        const rightY = rightIndices.map(i => y[i]);
        
        return {
            feature,
            threshold,
            left: this.buildTree(leftX, leftY, depth + 1),
            right: this.buildTree(rightX, rightY, depth + 1)
        };
    }

    fit(X: number[][], y: number[]) {
        this.root = this.buildTree(X, y);
    }

    private predictSingle(x: number[], node: any): number {
        if ('prediction' in node) {
            return node.prediction;
        }
        if (x[node.feature] <= node.threshold) {
            return this.predictSingle(x, node.left);
        }
        return this.predictSingle(x, node.right);
    }

    predict(X: number[][]): number[] {
        return X.map(x => this.predictSingle(x, this.root));
    }

    predictProba(X: number[][]): number[][] {
        return X.map(x => {
            const prob = this.predictSingle(x, this.root);
            return [1 - prob, prob];
        });
    }

    getFeatureImportance(): number[] {
        if (!this.root) return [];
        
        const importance = Array(this.featureNames.length).fill(0);
        const traverse = (node: any) => {
            if (!node) return;
            
            if ('feature' in node) {
                importance[node.feature]++;
            }
            
            traverse(node.left);
            traverse(node.right);
        };
        
        traverse(this.root);
        return importance;
    }
}

// Logistic Regression Implementation
class LogisticRegression implements MLModel {
    private weights: number[];
    private learningRate: number;
    private numIterations: number;

    constructor(learningRate: number = 0.01, numIterations: number = 1000) {
        this.learningRate = learningRate;
        this.numIterations = numIterations;
        this.weights = [];
    }

    private sigmoid(z: number): number {
        return 1 / (1 + Math.exp(-z));
    }

    private predictProbability(X: number[][]): number[] {
        return X.map(x => {
            const z = this.weights.reduce((sum, w, i) => sum + w * x[i], 0);
            return this.sigmoid(z);
        });
    }

    fit(X: number[][], y: number[]) {
        const nFeatures = X[0].length;
        this.weights = Array(nFeatures).fill(0);

        for (let iter = 0; iter < this.numIterations; iter++) {
            const predictions = this.predictProbability(X);
            const errors = predictions.map((p, i) => p - y[i]);

            for (let j = 0; j < nFeatures; j++) {
                const gradient = X.reduce((sum, x, i) => sum + x[j] * errors[i], 0) / X.length;
                this.weights[j] -= this.learningRate * gradient;
            }
        }
    }

    predict(X: number[][]): number[] {
        return this.predictProbability(X).map(p => p >= 0.5 ? 1 : 0);
    }

    predictProba(X: number[][]): number[][] {
        return X.map(x => {
            const prob = this.predictProbability([x])[0];
            return [1 - prob, prob];
        });
    }
}

// Update trainTestSplit function to ensure minimum test size
const trainTestSplit = (X: number[][], y: number[], testSize: number = 0.2) => {
    // Ensure we have at least 2 samples for testing
    const minTestSize = Math.max(2, Math.floor(X.length * testSize));
    const indices = Array.from({ length: X.length }, (_, i) => i);
    const shuffled = indices.sort(() => Math.random() - 0.5);
    
    const testIndices = shuffled.slice(0, minTestSize);
    const trainIndices = shuffled.slice(minTestSize);
    
    const XTrain = trainIndices.map(i => X[i]);
    const yTrain = trainIndices.map(i => y[i]);
    const XTest = testIndices.map(i => X[i]);
    const yTest = testIndices.map(i => y[i]);
    
    return { XTrain, yTrain, XTest, yTest };
};

// Update analyzeWorkers function
export const analyzeWorkers = (
    workers: TestWorker[],
    modelType: 'decision_tree' | 'logistic_regression' = 'decision_tree'
): MLResult => {
    // Ensure we have enough workers for analysis
    if (workers.length < 4) {
        throw new Error('Need at least 4 workers for meaningful analysis');
    }

    // Prepare data
    const X = workers.map(worker => [
        worker.rating,
        worker.workDaysThisWeek,
        worker.recentWorkHistory.reduce((a, b) => a + b, 0) / worker.recentWorkHistory.length,
        worker.basePayRate
    ]);
    
    const y = workers.map(worker => worker.isActive ? 1 : 0);
    const featureNames = ['Rating', 'Work Days', 'Average History', 'Base Pay Rate'];

    // Split data into train and test sets
    const { XTrain, yTrain, XTest, yTest } = trainTestSplit(X, y, 0.2);

    // Initialize and train model
    const model = modelType === 'decision_tree' 
        ? new DecisionTree(5, 2, featureNames)
        : new LogisticRegression(0.01, 1000);
    
    model.fit(XTrain, yTrain);

    // Make predictions on test set
    const yPred = model.predict(XTest);
    const yScore = model.predictProba ? model.predictProba(XTest).map(p => p[1]) : yPred;

    // Calculate metrics on test set
    const { accuracy, precision, recall, f1, tp, tn, fp, fn } = calculateMetrics(yTest, yPred);
    
    // Calculate ROC curve and AUC on test set
    const rocCurve = calculateROCCurve(yTest, yScore);
    const rocAuc = calculateROCAUC(rocCurve);

    // Calculate feature importance (only for decision tree)
    const featureImportance = modelType === 'decision_tree' && model.getFeatureImportance
        ? model.getFeatureImportance().map((imp: number, i: number) => ({
            feature: featureNames[i],
            importance: imp
        }))
        : featureNames.map(feature => ({ feature, importance: 0 }));

    // Create confusion matrix
    const confusionMatrix = [
        [tn, fp],
        [fn, tp]
    ];

    // Calculate work distribution insights
    const totalWorkDays = workers.reduce((sum, worker) => sum + worker.workDaysThisWeek, 0);
    const avgWorkDays = totalWorkDays / workers.length;
    const workersBelow4Days = workers.filter(w => w.workDaysThisWeek < 4).length;
    const workersAbove4Days = workers.filter(w => w.workDaysThisWeek > 4).length;
    const workersAt4Days = workers.filter(w => w.workDaysThisWeek === 4).length;

    // Calculate pay adjustment insights
    const avgPayRate = workers.reduce((sum, worker) => sum + worker.basePayRate, 0) / workers.length;
    const workersWithReducedPay = workers.filter(w => w.workDaysThisWeek < 4 && w.basePayRate < avgPayRate).length;
    const workersWithIncreasedPay = workers.filter(w => w.workDaysThisWeek > 4 && w.basePayRate > avgPayRate).length;

    // Calculate performance metrics
    const avgRating = workers.reduce((sum, worker) => sum + worker.rating, 0) / workers.length;
    const highPerformers = workers.filter(w => w.rating >= 4.0).length;
    const lowPerformers = workers.filter(w => w.rating < 3.5).length;

    // Generate scenario-specific conclusions
    const conclusions = {
        workDistribution: {
            status: avgWorkDays >= 4 ? 'Optimal' : 'Needs Improvement',
            message: avgWorkDays >= 4 
                ? `Current distribution: ${workersAt4Days} workers at 4 days, ${workersAbove4Days} above target`
                : `${workersBelow4Days} workers need more work days to reach 4-day target`,
            recommendation: avgWorkDays >= 4
                ? 'Maintain current distribution strategy'
                : 'Consider redistributing work from workers with >4 days to those with <4 days'
        },
        payAdjustment: {
            status: workersWithReducedPay > 0 ? 'Active' : 'Inactive',
            message: workersWithReducedPay > 0
                ? `${workersWithReducedPay} workers have reduced pay, ${workersWithIncreasedPay} have increased pay`
                : 'No workers currently have adjusted pay',
            recommendation: workersWithReducedPay > 0
                ? 'Monitor reduced-pay workers for potential work redistribution'
                : 'Consider implementing pay adjustments for workers with <4 work days'
        },
        overallEfficiency: {
            score: (avgWorkDays / 4) * 100, // Percentage of target work days
            message: avgWorkDays >= 4
                ? `System efficiently distributing work (${highPerformers} high performers, ${lowPerformers} need improvement)`
                : 'System needs optimization for better work distribution',
            recommendation: avgWorkDays >= 4
                ? 'Continue current strategy with focus on performance improvement'
                : 'Implement work redistribution and pay adjustment policies'
        },
        performanceInsights: {
            avgRating: avgRating.toFixed(2),
            highPerformers,
            lowPerformers,
            message: highPerformers > lowPerformers
                ? 'Good performance distribution with more high performers'
                : 'Need to focus on improving low performers'
        }
    };

    return {
        accuracy,
        precision,
        recall,
        f1,
        rocAuc,
        featureImportance,
        confusionMatrix,
        rocCurve,
        conclusions
    };
};

// Test Scenarios
export const testScenarios = {
    balanced: {
        name: "Balanced Distribution",
        description: "Equal work distribution with most workers at 4 days",
        workers: [
            { id: 'w1', rating: 4.5, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 200, isActive: true },
            { id: 'w2', rating: 3.8, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 180, isActive: true },
            { id: 'w3', rating: 4.2, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 220, isActive: true },
            { id: 'w4', rating: 3.5, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 160, isActive: true }
        ]
    },
    uneven: {
        name: "Uneven Distribution",
        description: "Some workers overworked, others underworked",
        workers: [
            { id: 'w1', rating: 4.8, workDaysThisWeek: 6, recentWorkHistory: [6, 6, 6, 6], basePayRate: 240, isActive: true },
            { id: 'w2', rating: 4.5, workDaysThisWeek: 5, recentWorkHistory: [5, 5, 5, 5], basePayRate: 220, isActive: true },
            { id: 'w3', rating: 4.2, workDaysThisWeek: 2, recentWorkHistory: [2, 2, 2, 2], basePayRate: 200, isActive: true },
            { id: 'w4', rating: 3.8, workDaysThisWeek: 1, recentWorkHistory: [1, 1, 1, 1], basePayRate: 180, isActive: true }
        ]
    },
    pay_adjusted: {
        name: "Pay Adjusted Scenario",
        description: "Workers with <4 days have reduced pay",
        workers: [
            { id: 'w1', rating: 4.5, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 200, isActive: true },
            { id: 'w2', rating: 4.2, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 200, isActive: true },
            { id: 'w3', rating: 3.8, workDaysThisWeek: 2, recentWorkHistory: [2, 2, 2, 2], basePayRate: 150, isActive: true },
            { id: 'w4', rating: 3.5, workDaysThisWeek: 2, recentWorkHistory: [2, 2, 2, 2], basePayRate: 140, isActive: true }
        ]
    },
    optimal: {
        name: "Optimal Distribution",
        description: "Perfect work distribution with pay incentives",
        workers: [
            { id: 'w1', rating: 4.8, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 220, isActive: true },
            { id: 'w2', rating: 4.5, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 210, isActive: true },
            { id: 'w3', rating: 4.2, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 200, isActive: true },
            { id: 'w4', rating: 4.0, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 190, isActive: true }
        ]
    },
    high_turnover: {
        name: "High Turnover Scenario",
        description: "Mix of new and experienced workers with varying work patterns",
        workers: [
            { id: 'w1', rating: 4.8, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 220, isActive: true },
            { id: 'w2', rating: 3.5, workDaysThisWeek: 3, recentWorkHistory: [3, 3, 3, 3], basePayRate: 180, isActive: true },
            { id: 'w3', rating: 4.2, workDaysThisWeek: 2, recentWorkHistory: [2, 2, 2, 2], basePayRate: 200, isActive: true },
            { id: 'w4', rating: 3.0, workDaysThisWeek: 1, recentWorkHistory: [1, 1, 1, 1], basePayRate: 160, isActive: true }
        ]
    },
    seasonal: {
        name: "Seasonal Work Pattern",
        description: "Workers with varying work patterns based on season",
        workers: [
            { id: 'w1', rating: 4.5, workDaysThisWeek: 5, recentWorkHistory: [5, 5, 5, 5], basePayRate: 200, isActive: true },
            { id: 'w2', rating: 4.0, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 190, isActive: true },
            { id: 'w3', rating: 3.8, workDaysThisWeek: 3, recentWorkHistory: [3, 3, 3, 3], basePayRate: 180, isActive: true },
            { id: 'w4', rating: 3.5, workDaysThisWeek: 2, recentWorkHistory: [2, 2, 2, 2], basePayRate: 170, isActive: true }
        ]
    },
    performance_based: {
        name: "Performance-Based Distribution",
        description: "Work distribution based on worker performance",
        workers: [
            { id: 'w1', rating: 4.8, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 220, isActive: true },
            { id: 'w2', rating: 4.5, workDaysThisWeek: 4, recentWorkHistory: [4, 4, 4, 4], basePayRate: 210, isActive: true },
            { id: 'w3', rating: 3.8, workDaysThisWeek: 3, recentWorkHistory: [3, 3, 3, 3], basePayRate: 180, isActive: true },
            { id: 'w4', rating: 3.2, workDaysThisWeek: 3, recentWorkHistory: [3, 3, 3, 3], basePayRate: 170, isActive: true }
        ]
    }
}; 