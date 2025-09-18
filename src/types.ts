export interface TestWorker {
    id: string;
    rating: number;
    workDaysThisWeek: number;
    recentWorkHistory: number[];
    basePayRate: number;
    isActive: boolean;
}

export interface TestJob {
    id: string;
    requiredSkills: string[];
    budget: number;
}

export interface MLResult {
    accuracy: number;
    precision: number;
    recall: number;
    f1: number;
    rocAuc: number;
    featureImportance: { feature: string; importance: number }[];
    confusionMatrix: number[][];
    rocCurve: { fpr: number; tpr: number; threshold: number }[];
}

export interface MLModel {
    predict: (features: number[][]) => number[];
    predictProba?: (features: number[][]) => number[][];
    getFeatureImportance?: () => number[];
}

export interface TestScenario {
    name: string;
    description: string;
    workers: TestWorker[];
} 