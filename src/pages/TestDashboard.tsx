import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, ArrowLeft } from 'lucide-react';
import { 
    calculateWorkerScore, 
    updateWorkerHistory, 
    getAdjustedPayRate, 
    shouldNotifyWorker,
    generateWorkerNotification
} from '../utils/jobDistribution';
import { Line, Bar } from 'react-chartjs-2';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    Filler,
    ArcElement
} from 'chart.js';
import { InfoButton } from '../components/InfoButton';
import { analyzeWorkers, testScenarios, MLResult } from '../utils/mlAnalysis';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    Filler,
    ArcElement
);

interface TestWorker {
    id: string;
    rating: number;
    workDaysThisWeek: number;
    recentWorkHistory: number[];
    basePayRate: number;
    isActive: boolean;
}

interface TestJob {
    id: string;
    requiredSkills: string[];
    budget: number;
}

type MLTheorySection = 'scoring' | 'payPrediction' | 'performance';

interface MLTheoryContent {
    title: string;
    content: string;
}

interface MLTheory {
    scoring: MLTheoryContent;
    payPrediction: MLTheoryContent;
    performance: MLTheoryContent;
}

// ML Model Types
interface MLModel {
    name: string;
    type: 'decision_tree' | 'logistic_regression' | 'knn';
    accuracy: number;
    precision: number;
    recall: number;
    f1: number;
    roc_auc: number;
    confusion_matrix: number[][];
    feature_importance?: number[];
}

interface MLTrainingData {
    features: number[][];
    labels: number[];
    feature_names: string[];
}

interface MLResults {
    models: MLModel[];
    best_model: MLModel;
    training_history: {
        epochs: number[];
        accuracy: number[];
        loss: number[];
    };
}

// ML Utility Functions
const trainTestSplit = (data: number[][], labels: number[], testSize: number = 0.2) => {
    const indices = Array.from({ length: data.length }, (_, i) => i);
    const shuffled = indices.sort(() => Math.random() - 0.5);
    const testCount = Math.floor(data.length * testSize);
    
    const trainIndices = shuffled.slice(testCount);
    const testIndices = shuffled.slice(0, testCount);
    
    const trainData = trainIndices.map((i: number) => data[i]);
    const testData = testIndices.map((i: number) => data[i]);
    const trainLabels = trainIndices.map((i: number) => labels[i]);
    const testLabels = testIndices.map((i: number) => labels[i]);
    
    return { trainData, testData, trainLabels, testLabels };
};

const calculateMetrics = (yTrue: number[], yPred: number[]) => {
    let tp = 0, tn = 0, fp = 0, fn = 0;
    
    for (let i = 0; i < yTrue.length; i++) {
        if (yTrue[i] === 1 && yPred[i] === 1) tp++;
        if (yTrue[i] === 0 && yPred[i] === 0) tn++;
        if (yTrue[i] === 0 && yPred[i] === 1) fp++;
        if (yTrue[i] === 1 && yPred[i] === 0) fn++;
    }
    
    const accuracy = (tp + tn) / (tp + tn + fp + fn);
    const precision = tp / (tp + fp);
    const recall = tp / (tp + fn);
    const f1 = 2 * (precision * recall) / (precision + recall);
    
    return { accuracy, precision, recall, f1 };
};

// Decision Tree Node Type
interface TreeNode {
    feature?: number;
    threshold?: number;
    left?: TreeNode;
    right?: TreeNode;
    prediction?: number;
}

class DecisionTree {
    private maxDepth: number;
    private minSamplesSplit: number;
    private root: TreeNode | null = null;

    constructor(maxDepth: number = 5, minSamplesSplit: number = 2) {
        this.maxDepth = maxDepth;
        this.minSamplesSplit = minSamplesSplit;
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

    private splitData(X: number[][], y: number[], featureIndex: number, threshold: number) {
        const leftIndices = X.map((x, i) => x[featureIndex] <= threshold ? i : -1).filter(i => i !== -1);
        const rightIndices = X.map((x, i) => x[featureIndex] > threshold ? i : -1).filter(i => i !== -1);
        
        const leftX = leftIndices.map(i => X[i]);
        const leftY = leftIndices.map(i => y[i]);
        const rightX = rightIndices.map(i => X[i]);
        const rightY = rightIndices.map(i => y[i]);
        
        return { leftX, leftY, rightX, rightY };
    }

    private findBestSplit(X: number[][], y: number[]) {
        let bestGini = Infinity;
        let bestFeature = 0;
        let bestThreshold = 0;
        
        for (let feature = 0; feature < X[0].length; feature++) {
            const values = [...new Set(X.map(x => x[feature]))];
            for (const threshold of values) {
                const { leftY, rightY } = this.splitData(X, y, feature, threshold);
                const gini = (leftY.length * this.calculateGini(leftY) + rightY.length * this.calculateGini(rightY)) / y.length;
                
                if (gini < bestGini) {
                    bestGini = gini;
                    bestFeature = feature;
                    bestThreshold = threshold;
                }
            }
        }
        
        return { feature: bestFeature, threshold: bestThreshold };
    }

    private buildTree(X: number[][], y: number[], depth: number = 0): TreeNode {
        if (depth >= this.maxDepth || y.length < this.minSamplesSplit || new Set(y).size === 1) {
            return { prediction: y.reduce((a, b) => a + b) / y.length };
        }
        
        const { feature, threshold } = this.findBestSplit(X, y);
        const { leftX, leftY, rightX, rightY } = this.splitData(X, y, feature, threshold);
        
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

    getFeatureImportance(featureIndex: number): number {
        if (!this.root) return 0;
        
        let importance = 0;
        const traverse = (node: TreeNode | undefined) => {
            if (!node) return;
            
            if (node.feature === featureIndex) {
                importance += 1;
            }
            
            traverse(node.left);
            traverse(node.right);
        };
        
        traverse(this.root);
        return importance;
    }
}

// Logistic Regression Implementation
class LogisticRegression {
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
}

// KNN Implementation
class KNN {
    private k: number;
    private X: number[][];
    private y: number[];

    constructor(k: number = 5) {
        this.k = k;
        this.X = [];
        this.y = [];
    }

    private euclideanDistance(a: number[], b: number[]): number {
        return Math.sqrt(
            a.reduce((sum, val, i) => sum + Math.pow(val - b[i], 2), 0)
        );
    }

    fit(X: number[][], y: number[]) {
        this.X = X;
        this.y = y;
    }

    predict(X: number[][]): number[] {
        return X.map(testPoint => {
            const distances = this.X.map((trainPoint, i) => ({
                distance: this.euclideanDistance(testPoint, trainPoint),
                label: this.y[i]
            }));

            distances.sort((a, b) => a.distance - b.distance);
            const kNearest = distances.slice(0, this.k);
            const labels = kNearest.map(n => n.label);
            
            // Return the most common label
            const counts = labels.reduce((acc, label) => {
                acc[label] = (acc[label] || 0) + 1;
                return acc;
            }, {} as Record<number, number>);

            return parseInt(Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]);
        });
    }
}

const MLTheoryModal: React.FC<{
    section: MLTheorySection | null;
    onClose: () => void;
    theory: MLTheory;
}> = ({ section, onClose, theory }) => {
    if (!section) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
            <div className="bg-[#FDF6E3] rounded-lg p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-6 sticky top-0 bg-[#FDF6E3] pb-4 border-b border-[#EEE8D5]">
                    <h2 className="text-3xl font-bold text-[#B58900]">{theory[section].title}</h2>
                    <button 
                        onClick={onClose} 
                        className="text-[#586E75] hover:text-[#B58900] transition-colors p-2 hover:bg-[#EEE8D5] rounded-full"
                    >
                        <ArrowLeft size={24} />
                    </button>
                </div>
                <div 
                    className="prose prose-solarized max-w-none"
                    dangerouslySetInnerHTML={{ __html: theory[section].content }}
                />
            </div>
        </div>
    );
};

// Add new interfaces for enhanced ML features
interface CrossValidationResults {
    train_scores: number[];
    test_scores: number[];
    mean_train_score: number;
    mean_test_score: number;
    std_train_score: number;
    std_test_score: number;
}

interface HyperparameterGrid {
    maxDepth?: number[];
    minSamplesSplit?: number[];
    learningRate?: number[];
    numIterations?: number[];
    k?: number[];
}

interface ROCPoint {
    fpr: number;
    tpr: number;
    threshold: number;
}

// Add cross-validation implementation
const kFoldCrossValidation = (X: number[][], y: number[], k: number = 5, model: any): CrossValidationResults => {
    const n = X.length;
    const foldSize = Math.floor(n / k);
    const trainScores: number[] = [];
    const testScores: number[] = [];

    for (let i = 0; i < k; i++) {
        const testStart = i * foldSize;
        const testEnd = (i + 1) * foldSize;
        
        const XTest = X.slice(testStart, testEnd);
        const yTest = y.slice(testStart, testEnd);
        const XTrain = [...X.slice(0, testStart), ...X.slice(testEnd)];
        const yTrain = [...y.slice(0, testStart), ...y.slice(testEnd)];

        model.fit(XTrain, yTrain);
        
        const trainPredictions = model.predict(XTrain);
        const testPredictions = model.predict(XTest);
        
        const trainScore = calculateMetrics(yTrain, trainPredictions).accuracy;
        const testScore = calculateMetrics(yTest, testPredictions).accuracy;
        
        trainScores.push(trainScore);
        testScores.push(testScore);
    }

    return {
        train_scores: trainScores,
        test_scores: testScores,
        mean_train_score: trainScores.reduce((a, b) => a + b) / k,
        mean_test_score: testScores.reduce((a, b) => a + b) / k,
        std_train_score: Math.sqrt(trainScores.reduce((sq, n) => sq + Math.pow(n - trainScores.reduce((a, b) => a + b) / k, 2), 0) / k),
        std_test_score: Math.sqrt(testScores.reduce((sq, n) => sq + Math.pow(n - testScores.reduce((a, b) => a + b) / k, 2), 0) / k)
    };
};

// Add hyperparameter tuning
const gridSearch = (X: number[][], y: number[], modelType: 'decision_tree' | 'logistic_regression' | 'knn', paramGrid: HyperparameterGrid) => {
    let bestScore = -Infinity;
    let bestParams: any = {};
    let bestModel: any = null;

    if (modelType === 'decision_tree') {
        for (const maxDepth of paramGrid.maxDepth || [3, 5, 7]) {
            for (const minSamplesSplit of paramGrid.minSamplesSplit || [2, 5, 10]) {
                const model = new DecisionTree(maxDepth, minSamplesSplit);
                const cvResults = kFoldCrossValidation(X, y, 5, model);
                if (cvResults.mean_test_score > bestScore) {
                    bestScore = cvResults.mean_test_score;
                    bestParams = { maxDepth, minSamplesSplit };
                    bestModel = model;
                }
            }
        }
    } else if (modelType === 'logistic_regression') {
        for (const learningRate of paramGrid.learningRate || [0.001, 0.01, 0.1]) {
            for (const numIterations of paramGrid.numIterations || [100, 500, 1000]) {
                const model = new LogisticRegression(learningRate, numIterations);
                const cvResults = kFoldCrossValidation(X, y, 5, model);
                if (cvResults.mean_test_score > bestScore) {
                    bestScore = cvResults.mean_test_score;
                    bestParams = { learningRate, numIterations };
                    bestModel = model;
                }
            }
        }
    } else if (modelType === 'knn') {
        for (const k of paramGrid.k || [3, 5, 7, 9]) {
            const model = new KNN(k);
            const cvResults = kFoldCrossValidation(X, y, 5, model);
            if (cvResults.mean_test_score > bestScore) {
                bestScore = cvResults.mean_test_score;
                bestParams = { k };
                bestModel = model;
            }
        }
    }

    return { bestModel, bestParams, bestScore };
};

// Add ROC curve calculation
const calculateROCCurve = (yTrue: number[], yScore: number[]): ROCPoint[] => {
    const thresholds = [...new Set(yScore)].sort((a, b) => b - a);
    const rocPoints: ROCPoint[] = [];

    for (const threshold of thresholds) {
        const yPred = yScore.map(score => score >= threshold ? 1 : 0);
        let tp = 0, fp = 0, tn = 0, fn = 0;

        for (let i = 0; i < yTrue.length; i++) {
            if (yTrue[i] === 1 && yPred[i] === 1) tp++;
            if (yTrue[i] === 0 && yPred[i] === 1) fp++;
            if (yTrue[i] === 0 && yPred[i] === 0) tn++;
            if (yTrue[i] === 1 && yPred[i] === 0) fn++;
        }

        const tpr = tp / (tp + fn);
        const fpr = fp / (fp + tn);

        rocPoints.push({ fpr, tpr, threshold });
    }

    return rocPoints;
};

// Add feature importance calculation
const calculateFeatureImportance = (X: number[][], y: number[], featureNames: string[]): { feature: string; importance: number }[] => {
    const model = new DecisionTree();
    model.fit(X, y);
    
    // Calculate feature importance based on Gini impurity reduction
    const importance = featureNames.map((feature, index) => ({
        feature,
        importance: model.getFeatureImportance(index)
    }));

    return importance.sort((a, b) => b.importance - a.importance);
};

const TestDashboard: React.FC = () => {
    const navigate = useNavigate();
    const [isAdmin, setIsAdmin] = useState(false);
    
    // Check admin status on mount
    useEffect(() => {
        const adminStatus = localStorage.getItem('isAdmin');
        setIsAdmin(adminStatus === 'true');
    }, []);

    const [workers, setWorkers] = useState<TestWorker[]>([
        {
            id: 'worker1',
            rating: 4.5,
            workDaysThisWeek: 0,
            recentWorkHistory: [0, 0, 0, 0],
            basePayRate: 200,
            isActive: true
        },
        {
            id: 'worker2',
            rating: 3.8,
            workDaysThisWeek: 2,
            recentWorkHistory: [2, 1, 3, 2],
            basePayRate: 180,
            isActive: true
        },
        {
            id: 'worker3',
            rating: 4.2,
            workDaysThisWeek: 4,
            recentWorkHistory: [4, 3, 2, 4],
            basePayRate: 220,
            isActive: true
        }
    ]);

    const testJob: TestJob = {
        id: 'job1',
        requiredSkills: ['skill1', 'skill2'],
        budget: 1000
    };

    const [selectedWorker, setSelectedWorker] = useState<string>('worker1');
    const [notifications, setNotifications] = useState<string[]>([]);
    const [simulationSpeed, setSimulationSpeed] = useState<number>(1000); // ms

    // New state for enhanced features
    const [searchWorker, setSearchWorker] = useState('');
    const [predictedPay, setPredictedPay] = useState<number | null>(null);
    const [mlInsights, setMlInsights] = useState<string[]>([]);
    const [performanceMetrics, setPerformanceMetrics] = useState({
        accuracy: 0.85,
        precision: 0.82,
        recall: 0.88
    });

    // New state for info modals
    const [showInfoModal, setShowInfoModal] = useState<MLTheorySection | null>(null);

    // ML Theory content
    const mlTheory: MLTheory = {
        scoring: {
            title: "📊 Worker Scoring System",
            content: `
            <div class="text-[#586E75] space-y-6">
                <h1 class="text-3xl font-bold text-[#B58900] mb-6">Worker Scoring System</h1>
                
                <div class="bg-[#EEE8D5] p-6 rounded-lg">
                    <h2 class="text-xl font-semibold text-[#B58900] mb-4">How it works</h2>
                    <p class="text-lg mb-4">Think of worker scoring like a video game level-up system! 🎮</p>
                    <ul class="list-disc pl-6 space-y-2">
                        <li>Each worker gets points based on their performance</li>
                        <li>Like in games, better performance = higher score</li>
                        <li>The system looks at three main things:
                            <ol class="list-decimal pl-4 mt-2 space-y-1">
                                <li class="text-[#7D7B8D]">Rating (40%): How good they are at their job</li>
                                <li class="text-[#7D7B8D]">Work Days (30%): How often they work</li>
                                <li class="text-[#859900]">History (30%): How consistent they are</li>
                            </ol>
                        </li>
                    </ul>
                </div>

                <div class="bg-[#EEE8D5] p-6 rounded-lg">
                    <h2 class="text-xl font-semibold text-[#B58900] mb-4">🎯 Real Example</h2>
                    <div class="grid grid-cols-2 gap-6">
                        <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                            <h3 class="font-semibold text-[#7D7B8D] mb-2">Good Worker</h3>
                            <ul class="list-disc pl-4 space-y-1">
                                <li>Rating: 4.5/5</li>
                                <li>Work Days: 3/4</li>
                                <li>Good History</li>
                            </ul>
                        </div>
                        <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                            <h3 class="font-semibold text-[#7D7B8D] mb-2">Average Worker</h3>
                            <ul class="list-disc pl-4 space-y-1">
                                <li>Rating: 3/5</li>
                                <li>Work Days: 2/4</li>
                                <li>Poor History</li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div class="bg-[#EEE8D5] p-6 rounded-lg">
                    <h2 class="text-xl font-semibold text-[#B58900] mb-4">💡 Why it matters</h2>
                    <ul class="list-disc pl-6 space-y-2">
                        <li>Helps find the best workers</li>
                        <li>Makes fair decisions about pay</li>
                        <li>Rewards consistent performance</li>
                    </ul>
                </div>

                <div class="bg-[#EEE8D5] p-6 rounded-lg">
                    <h2 class="text-xl font-semibold text-[#B58900] mb-6">🔬 Technical Details</h2>
                    
                    <div class="space-y-8">
                        <div>
                            <h3 class="text-lg font-semibold text-[#7D7B8D] mb-3">1. Decision Trees 🌳</h3>
                            <div class="ml-4 space-y-4">
                                <div>
                                    <h4 class="font-medium text-[#7D7B8D] mb-2">Basics</h4>
                                    <div class="text-[#586E75] space-y-4">
                                        <p>Decision Trees are one of the most fundamental and intuitive machine learning algorithms. Think of them as a series of yes/no questions that help us make decisions, much like the game "20 Questions".</p>
                                        
                                        <p><strong>Key Concepts:</strong></p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li><strong>Supervised Learning:</strong> The algorithm learns from labeled data (data where we know the correct answers)</li>
                                            <li><strong>Classification & Regression:</strong> Can predict both categories (like "good worker" or "poor worker") and numerical values (like pay rate)</li>
                                            <li><strong>Tree Structure:</strong> 
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Root Node: The first question/decision</li>
                                                    <li>Internal Nodes: Questions that split the data</li>
                                                    <li>Leaf Nodes: Final predictions/decisions</li>
                                                </ul>
                                            </li>
                                        </ul>

                                        <p><strong>Real-world Analogy:</strong></p>
                                        <p>Imagine you're trying to decide whether to hire a worker. You might ask:</p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li>Is their rating above 4? (Yes/No)</li>
                                            <li>If yes, do they work at least 3 days a week? (Yes/No)</li>
                                            <li>If no, do they have good history? (Yes/No)</li>
                                        </ul>
                                        <p>Each answer leads you down a different path in the tree until you reach a final decision.</p>

                                        <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900] mt-4">
                                            <h4 class="font-medium text-[#7D7B8D] mb-2">Learning Resources</h4>
                                            <ul class="list-disc pl-6 space-y-2">
                                                <li>
                                                    <a href="https://en.wikipedia.org/wiki/Decision_tree_learning" 
                                                       target="_blank" 
                                                       rel="noopener noreferrer"
                                                       class="text-[#268BD2] hover:text-[#B58900]">
                                                        Decision Trees - Wikipedia
                                                    </a>
                                                </li>
                                                <li>
                                                    <a href="https://scikit-learn.org/stable/modules/tree.html" 
                                                       target="_blank" 
                                                       rel="noopener noreferrer"
                                                       class="text-[#268BD2] hover:text-[#B58900]">
                                                        Scikit-learn Decision Trees Documentation
                                                    </a>
                                                </li>
                                                <li>
                                                    <a href="https://www.analyticsvidhya.com/blog/2021/08/decision-tree-algorithm/" 
                                                       target="_blank" 
                                                       rel="noopener noreferrer"
                                                       class="text-[#268BD2] hover:text-[#B58900]">
                                                        Decision Trees Explained - Analytics Vidhya
                                                    </a>
                                                </li>
                                                <li>
                                                    <a href="https://www.geeksforgeeks.org/decision-tree/" 
                                                       target="_blank" 
                                                       rel="noopener noreferrer"
                                                       class="text-[#268BD2] hover:text-[#B58900]">
                                                        Decision Tree Implementation - GeeksforGeeks
                                                    </a>
                                                </li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                                
                                <div>
                                    <h4 class="font-medium text-[#7D7B8D] mb-2">How it works</h4>
                                    <div class="text-[#586E75] space-y-4">
                                        <p><strong>Step-by-Step Process:</strong></p>
                                        <ol class="list-decimal pl-6 space-y-2">
                                            <li><strong>Data Preparation:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Collect worker data (ratings, work days, history)</li>
                                                    <li>Clean and preprocess the data</li>
                                                    <li>Split into training and testing sets</li>
                                                </ul>
                                            </li>
                                            <li><strong>Tree Building:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Start with all data at the root</li>
                                                    <li>Find the best feature to split on</li>
                                                    <li>Create branches for each possible value</li>
                                                    <li>Repeat for each branch until stopping criteria met</li>
                                                </ul>
                                            </li>
                                            <li><strong>Making Predictions:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Start at the root node</li>
                                                    <li>Follow the path based on feature values</li>
                                                    <li>Reach a leaf node for the prediction</li>
                                                </ul>
                                            </li>
                                        </ol>

                                        <p><strong>Example with Worker Data:</strong></p>
                                        <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                                            <p class="font-mono text-[#2AA198]">1. Start with all workers</p>
                                            <p class="font-mono text-[#2AA198]">2. Best split: Rating > 4.0</p>
                                            <p class="font-mono text-[#2AA198]">   - Left branch: Rating ≤ 4.0</p>
                                            <p class="font-mono text-[#2AA198]">   - Right branch: Rating > 4.0</p>
                                            <p class="font-mono text-[#2AA198]">3. For Rating > 4.0:</p>
                                            <p class="font-mono text-[#2AA198]">   - Next split: Work Days ≥ 3</p>
                                            <p class="font-mono text-[#2AA198]">4. Continue until pure nodes or max depth</p>
                                        </div>
                                    </div>
                                </div>
                                
                                <div>
                                    <h4 class="font-medium text-[#7D7B8D] mb-2">Advanced</h4>
                                    <div class="text-[#586E75] space-y-4">
                                        <p><strong>Mathematical Foundations:</strong></p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li><strong>Gini Impurity:</strong>
                                                <p class="ml-4">Measures how often a randomly chosen element would be incorrectly labeled. Formula:</p>
                                                <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900] ml-4">
                                                    <p class="font-mono text-[#2AA198]">Gini = 1 - Σ(p_i)²</p>
                                                    <p class="font-mono text-[#2AA198]">where p_i is the probability of class i</p>
                                                </div>
                                            </li>
                                            <li><strong>Information Gain:</strong>
                                                <p class="ml-4">Measures the reduction in entropy after splitting. Formula:</p>
                                                <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900] ml-4">
                                                    <p class="font-mono text-[#2AA198]">IG = Entropy(parent) - Σ(weight * Entropy(child))</p>
                                                </div>
                                            </li>
                                        </ul>

                                        <p><strong>Advanced Techniques:</strong></p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li><strong>Pruning:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Pre-pruning: Stop growing tree early</li>
                                                    <li>Post-pruning: Remove branches after full growth</li>
                                                    <li>Cost-complexity pruning: Balance tree size and accuracy</li>
                                                </ul>
                                            </li>
                                            <li><strong>Ensemble Methods:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Random Forests: Multiple trees with random features</li>
                                                    <li>Gradient Boosting: Trees built sequentially to correct errors</li>
                                                    <li>XGBoost: Optimized gradient boosting with regularization</li>
                                                </ul>
                                            </li>
                                        </ul>

                                        <p><strong>Practical Considerations:</strong></p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li><strong>Hyperparameter Tuning:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Max depth: How deep the tree can grow</li>
                                                    <li>Min samples split: Minimum samples to split a node</li>
                                                    <li>Min samples leaf: Minimum samples in a leaf node</li>
                                                </ul>
                                            </li>
                                            <li><strong>Feature Importance:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>How much each feature contributes to predictions</li>
                                                    <li>Calculated based on Gini importance or permutation importance</li>
                                                </ul>
                                            </li>
                                        </ul>
                                    </div>
                                </div>
                                
                                <div>
                                    <h4 class="font-medium text-[#7D7B8D] mb-2">Calculation Example</h4>
                                    <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                                        <p class="font-mono text-[#2AA198]">Gini impurity = 1 - Σ(p_i)²</p>
                                        <p class="font-mono text-[#2AA198]">For a node with 3 good workers and 2 poor workers:</p>
                                        <p class="font-mono text-[#2AA198]">Gini = 1 - (3/5)² - (2/5)² = 0.48</p>
                                        <p class="font-mono text-[#2AA198]">Best split minimizes weighted Gini of child nodes</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div>
                            <h3 class="text-lg font-semibold text-[#7D7B8D] mb-3">2. Logistic Regression 📈</h3>
                            <div class="ml-4 space-y-4">
                                <div>
                                    <h4 class="font-medium text-[#7D7B8D] mb-2">Basics</h4>
                                    <div class="text-[#586E75] space-y-4">
                                        <p>Logistic Regression is a fundamental classification algorithm that predicts the probability of an event occurring. Despite its name, it's used for classification, not regression.</p>
                                        
                                        <p><strong>Key Concepts:</strong></p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li><strong>Binary Classification:</strong> Predicts one of two possible outcomes (e.g., good/poor worker)</li>
                                            <li><strong>Probability Estimation:</strong> Outputs values between 0 and 1 representing probability</li>
                                            <li><strong>Sigmoid Function:</strong> Transforms linear predictions into probabilities</li>
                                        </ul>

                                        <p><strong>Real-world Analogy:</strong></p>
                                        <p>Think of it like a risk assessment system:</p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li>Weights different factors (rating, work days, history)</li>
                                            <li>Combines them to get a risk score</li>
                                            <li>Converts the score to a probability</li>
                                            <li>Makes a decision based on the probability</li>
                                        </ul>

                                        <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900] mt-4">
                                            <h4 class="font-medium text-[#7D7B8D] mb-2">Learning Resources</h4>
                                            <ul class="list-disc pl-6 space-y-2">
                                                <li>
                                                    <a href="https://en.wikipedia.org/wiki/Logistic_regression" 
                                                       target="_blank" 
                                                       rel="noopener noreferrer"
                                                       class="text-[#268BD2] hover:text-[#B58900]">
                                                        Logistic Regression - Wikipedia
                                                    </a>
                                                </li>
                                                <li>
                                                    <a href="https://scikit-learn.org/stable/modules/linear_model.html#logistic-regression" 
                                                       target="_blank" 
                                                       rel="noopener noreferrer"
                                                       class="text-[#268BD2] hover:text-[#B58900]">
                                                        Scikit-learn Logistic Regression Documentation
                                                    </a>
                                                </li>
                                                <li>
                                                    <a href="https://www.analyticsvidhya.com/blog/2021/08/conceptual-understanding-of-logistic-regression-for-data-science-beginners/" 
                                                       target="_blank" 
                                                       rel="noopener noreferrer"
                                                       class="text-[#268BD2] hover:text-[#B58900]">
                                                        Logistic Regression Explained - Analytics Vidhya
                                                    </a>
                                                </li>
                                                <li>
                                                    <a href="https://www.geeksforgeeks.org/understanding-logistic-regression/" 
                                                       target="_blank" 
                                                       rel="noopener noreferrer"
                                                       class="text-[#268BD2] hover:text-[#B58900]">
                                                        Understanding Logistic Regression - GeeksforGeeks
                                                    </a>
                                                </li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                                
                                <div>
                                    <h4 class="font-medium text-[#7D7B8D] mb-2">How it works</h4>
                                    <div class="text-[#586E75] space-y-4">
                                        <p><strong>Step-by-Step Process:</strong></p>
                                        <ol class="list-decimal pl-6 space-y-2">
                                            <li><strong>Model Setup:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Define the logistic function (sigmoid)</li>
                                                    <li>Initialize weights for each feature</li>
                                                    <li>Set learning rate and other parameters</li>
                                                </ul>
                                            </li>
                                            <li><strong>Training Process:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Calculate predictions using current weights</li>
                                                    <li>Compute error between predictions and actual values</li>
                                                    <li>Update weights to reduce error</li>
                                                    <li>Repeat until convergence</li>
                                                </ul>
                                            </li>
                                            <li><strong>Making Predictions:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Calculate weighted sum of features</li>
                                                    <li>Apply sigmoid function to get probability</li>
                                                    <li>Classify based on probability threshold</li>
                                                </ul>
                                            </li>
                                        </ol>

                                        <p><strong>Example with Worker Data:</strong></p>
                                        <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                                            <p class="font-mono text-[#2AA198]">1. Start with worker features:</p>
                                            <p class="font-mono text-[#2AA198]">   rating = 4.5, work_days = 3, history = 0.8</p>
                                            <p class="font-mono text-[#2AA198]">2. Apply weights:</p>
                                            <p class="font-mono text-[#2AA198]">   weights = [0.4, 0.3, 0.3]</p>
                                            <p class="font-mono text-[#2AA198]">3. Calculate z:</p>
                                            <p class="font-mono text-[#2AA198]">   z = 0.4*4.5 + 0.3*3 + 0.3*0.8 = 2.94</p>
                                            <p class="font-mono text-[#2AA198]">4. Apply sigmoid:</p>
                                            <p class="font-mono text-[#2AA198]">   probability = 1/(1 + e^(-2.94)) ≈ 0.95</p>
                                        </div>
                                    </div>
                                </div>
                                
                                <div>
                                    <h4 class="font-medium text-[#7D7B8D] mb-2">Advanced</h4>
                                    <div class="text-[#586E75] space-y-4">
                                        <p><strong>Mathematical Foundations:</strong></p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li><strong>Sigmoid Function:</strong>
                                                <p class="ml-4">Transforms any real number to a probability between 0 and 1:</p>
                                                <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900] ml-4">
                                                    <p class="font-mono text-[#2AA198]">σ(z) = 1/(1 + e^(-z))</p>
                                                </div>
                                            </li>
                                            <li><strong>Loss Function (Cross-Entropy):</strong>
                                                <p class="ml-4">Measures how far predictions are from actual values:</p>
                                                <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900] ml-4">
                                                    <p class="font-mono text-[#2AA198]">L = -[y*log(p) + (1-y)*log(1-p)]</p>
                                                </div>
                                            </li>
                                        </ul>

                                        <p><strong>Advanced Techniques:</strong></p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li><strong>Regularization:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>L1 (Lasso): Adds absolute value of weights to loss</li>
                                                    <li>L2 (Ridge): Adds squared weights to loss</li>
                                                    <li>Elastic Net: Combination of L1 and L2</li>
                                                </ul>
                                            </li>
                                            <li><strong>Optimization Methods:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Gradient Descent: Basic weight update method</li>
                                                    <li>Stochastic GD: Updates using single samples</li>
                                                    <li>Adam: Adaptive learning rates for each parameter</li>
                                                </ul>
                                            </li>
                                        </ul>

                                        <p><strong>Model Evaluation:</strong></p>
                                        <ul class="list-disc pl-6 space-y-2">
                                            <li><strong>Metrics:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Accuracy: Overall correct predictions</li>
                                                    <li>Precision: Correct positive predictions</li>
                                                    <li>Recall: Actual positives correctly predicted</li>
                                                    <li>F1 Score: Harmonic mean of precision and recall</li>
                                                </ul>
                                            </li>
                                            <li><strong>ROC Curve:</strong>
                                                <ul class="list-disc pl-6 mt-2">
                                                    <li>Plots True Positive Rate vs False Positive Rate</li>
                                                    <li>AUC (Area Under Curve) measures overall performance</li>
                                                </ul>
                                            </li>
                                        </ul>
                                    </div>
                                </div>
                                
                                <div>
                                    <h4 class="font-medium text-[#7D7B8D] mb-2">Calculation Example</h4>
                                    <div class="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                                        <p class="font-mono text-[#2AA198]">For a worker with:</p>
                                        <p class="font-mono text-[#2AA198]">rating = 4.5, work_days = 3, history = 0.8</p>
                                        <p class="font-mono text-[#2AA198]">weights = [0.4, 0.3, 0.3]</p>
                                        <p class="font-mono text-[#2AA198]">z = 0.4*4.5 + 0.3*3 + 0.3*0.8 = 2.94</p>
                                        <p class="font-mono text-[#2AA198]">Probability = 1/(1 + e^(-2.94)) ≈ 0.95</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            `
        },
        payPrediction: {
            title: "💰 Smart Pay Calculator",
            content: `
            Imagine a smart calculator that knows exactly how much to pay workers! 🧮

            🔍 How it works:
            - Looks at how well workers perform
            - Checks how often they work
            - Considers their experience
            - Uses this info to suggest fair pay

            🎯 Real Example:
            Worker A:
            - Works hard every day
            - Gets good ratings
            - Shows up on time
            → Gets higher pay

            Worker B:
            - Misses work often
            - Gets average ratings
            - Sometimes late
            → Gets standard pay

            💡 Why it matters:
            - Fair pay for everyone
            - Rewards good workers
            - Helps plan budgets

            🔬 Technical Details:

            1. Gradient Descent 📉
               - Basics: Finds best pay rates
               - How it works:
                 * Starts with random pay rates
                 * Adjusts rates to minimize error
                 * Moves in direction of steepest descent
               - Advanced:
                 * Learning rate scheduling
                 * Momentum optimization
                 * Adam optimizer
               - Calculation Example:
                 * Initial pay rate: $15/hr
                 * Error: $2/hr
                 * Learning rate: 0.1
                 * New pay rate = 15 - (0.1 * 2) = $14.8/hr
                 * Repeat until error minimized

            2. Learning Rate Scheduling ⏱️
               - Basics: Adjusts how fast model learns
               - How it works:
                 * Starts with large learning rate
                 * Decreases as training progresses
               - Advanced:
                 * Exponential decay
                 * Cosine annealing
                 * Cyclical learning rates
               - Calculation Example:
                 * Initial learning rate: 0.1
                 * Decay rate: 0.95
                 * After 10 epochs:
                   New rate = 0.1 * (0.95)^10 ≈ 0.059
                 * Formula: lr = lr₀ * decay^epoch

            3. Regularization 🛡️
               - Basics: Prevents overpaying
               - How it works:
                 * Adds penalty to large pay rates
                 * Keeps predictions reasonable
               - Advanced:
                 * L1 (Lasso) regularization
                 * L2 (Ridge) regularization
                 * Elastic Net combination
               - Calculation Example:
                 * Base pay: $20/hr
                 * L2 penalty: λ = 0.1
                 * Regularized cost = MSE + λ * (pay_rate)²
                 * For pay_rate = $25:
                   Cost = MSE + 0.1 * (25)² = MSE + 62.5

            4. Early Stopping ⏹️
               - Basics: Stops training at right time
               - How it works:
                 * Monitors validation error
                 * Stops when error stops improving
               - Advanced:
                 * Patience parameter
                 * Restore best weights
                 * Learning curve analysis
               - Calculation Example:
                 * Validation errors:
                   Epoch 1: 2.5
                   Epoch 2: 2.3
                   Epoch 3: 2.2
                   Epoch 4: 2.2
                   Epoch 5: 2.3
                 * Patience = 2
                 * Stops at Epoch 4 (no improvement for 2 epochs)

            5. Hyperparameter Tuning 🎛️
               - Basics: Finds best model settings
               - How it works:
                 * Tries different combinations
                 * Picks best performing settings
               - Advanced:
                 * Grid search
                 * Random search
                 * Bayesian optimization
               - Calculation Example:
                 * Grid search space:
                   learning_rate = [0.01, 0.1, 1.0]
                   regularization = [0.1, 1.0, 10.0]
                 * Tests all 9 combinations
                 * Best combination: lr=0.1, reg=1.0
                 * Validation score: 0.85
            `
        },
        performance: {
            title: "📈 Performance Tracker",
            content: `
            Think of this as a fitness tracker for work performance! 🏃‍♂️

            🔍 What it tracks:
            - Accuracy: How often workers do things right
            - Speed: How quickly they complete tasks
            - Reliability: How dependable they are

            🎯 Real Example:
            Good Performance:
            - Makes few mistakes
            - Works efficiently
            - Always on time
            → Gets more opportunities

            Poor Performance:
            - Makes many mistakes
            - Works slowly
            - Often late
            → Gets help to improve

            💡 Why it matters:
            - Helps workers improve
            - Shows what's working well
            - Makes the team stronger

            🔬 Technical Details:

            1. Classification Metrics 📊
               - Basics: Measures prediction quality
               - How it works:
                 * Accuracy = (TP + TN) / (TP + TN + FP + FN)
                 * Precision = TP / (TP + FP)
                 * Recall = TP / (TP + FN)
               - Advanced:
                 * F1 Score = 2 * (Precision * Recall) / (Precision + Recall)
                 * Matthews Correlation Coefficient
                 * Balanced Accuracy
               - Calculation Example:
                 * TP = 80, TN = 70, FP = 20, FN = 30
                 * Accuracy = (80 + 70) / (80 + 70 + 20 + 30) = 0.75
                 * Precision = 80 / (80 + 20) = 0.8
                 * Recall = 80 / (80 + 30) = 0.727
                 * F1 = 2 * (0.8 * 0.727) / (0.8 + 0.727) = 0.762

            2. ROC Analysis 📈
               - Basics: Shows model's discrimination ability
               - How it works:
                 * Plots True Positive Rate vs False Positive Rate
                 * AUC measures overall performance
               - Advanced:
                 * ROC curve interpretation
                 * Optimal threshold selection
                 * Partial AUC for specific ranges
               - Calculation Example:
                 * Threshold = 0.5:
                   TPR = 0.8, FPR = 0.2
                 * Threshold = 0.7:
                   TPR = 0.6, FPR = 0.1
                 * AUC = Area under ROC curve
                 * For perfect classifier: AUC = 1.0

            3. Confusion Matrix 📋
               - Basics: Shows prediction errors
               - How it works:
                 * Rows: Actual classes
                 * Columns: Predicted classes
               - Advanced:
                 * Normalized confusion matrix
                 * Error analysis
                 * Class imbalance handling
               - Calculation Example:
                 * Actual: [1,1,0,1,0]
                 * Predicted: [1,0,0,1,1]
                 * Matrix:
                   [[1, 1],  # TN=1, FP=1
                    [1, 2]]  # FN=1, TP=2
                 * Error rate = (FP + FN) / Total = 2/5 = 0.4

            4. Feature Importance 🔍
               - Basics: Shows what matters most
               - How it works:
                 * Measures impact of each feature
                 * Ranks features by importance
               - Advanced:
                 * Permutation importance
                 * SHAP values
                 * Partial dependence plots
               - Calculation Example:
                 * Features: [rating, work_days, history]
                 * Importance scores: [0.4, 0.3, 0.3]
                 * Permutation importance:
                   Original accuracy: 0.85
                   After shuffling rating: 0.75
                   Importance = 0.85 - 0.75 = 0.1

            5. Model Calibration ⚖️
               - Basics: Makes probabilities accurate
               - How it works:
                 * Adjusts predicted probabilities
                 * Makes them match actual frequencies
               - Advanced:
                 * Platt scaling
                 * Isotonic regression
                 * Calibration curves
               - Calculation Example:
                 * Predicted probabilities: [0.8, 0.6, 0.4]
                 * Actual outcomes: [1, 1, 0]
                 * Calibrated probabilities:
                   [0.85, 0.65, 0.35]
                 * Brier score = 0.1 (measures calibration)
            `
        }
    };

    // Simulate work day
    const simulateWorkDay = () => {
        setWorkers(prevWorkers => 
            prevWorkers.map(worker => {
                const updatedWorker = updateWorkerHistory(worker, true);
                if (shouldNotifyWorker(updatedWorker)) {
                    const notification = generateWorkerNotification(updatedWorker);
                    setNotifications(prev => [...prev, notification]);
                    
                    // Generate ML insights
                    const insights = generateMlInsights(updatedWorker);
                    setMlInsights(prev => [...prev, ...insights]);
                }
                return updatedWorker;
            })
        );
    };

    // Reset week
    const resetWeek = () => {
        setWorkers(prevWorkers => 
            prevWorkers.map(worker => ({
                ...worker,
                workDaysThisWeek: 0,
                isActive: true
            }))
        );
    };

    // Get worker metrics
    const getWorkerMetrics = (worker: TestWorker) => {
        const score = calculateWorkerScore(worker, testJob);
        const payRate = getAdjustedPayRate(worker, worker.basePayRate);
        return { score, payRate };
    };

    // Generate ML insights
    const generateMlInsights = (worker: TestWorker) => {
        const insights = [];
        if (worker.workDaysThisWeek >= 4) {
            insights.push(`Worker ${worker.id} has reached optimal work days. ML model suggests maintaining current pay rate.`);
        }
        if (worker.rating > 4.5) {
            insights.push(`High rating detected for Worker ${worker.id}. Consider premium job assignments.`);
        }
        return insights;
    };

    // Predict pay for searched worker
    const predictPay = () => {
        const worker = workers.find(w => w.id === searchWorker);
        if (worker) {
            const { payRate } = getWorkerMetrics(worker);
            setPredictedPay(payRate);
        }
    };

    // Chart data for selected worker
    const getChartData = () => {
        const worker = workers.find(w => w.id === selectedWorker);
        if (!worker) return null;

        return {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [
                {
                    label: 'Work Days',
                    data: Array(7).fill(0).map((_, i) => 
                        i < worker.workDaysThisWeek ? 1 : 0
                    ),
                    borderColor: '#4F46E5',
                    backgroundColor: 'rgba(79, 70, 229, 0.1)',
                    tension: 0.4,
                    fill: true
                }
            ]
        };
    };

    // Enhanced chart data
    const getEnhancedChartData = () => {
        const worker = workers.find(w => w.id === selectedWorker);
        if (!worker) return null;

        return {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [
                {
                    label: 'Work Days',
                    data: Array(7).fill(0).map((_, i) => 
                        i < worker.workDaysThisWeek ? 1 : 0
                    ),
                    borderColor: '#4F46E5',
                    backgroundColor: 'rgba(79, 70, 229, 0.1)',
                    tension: 0.4,
                    fill: true
                },
                {
                    label: 'Predicted Performance',
                    data: Array(7).fill(0).map((_, i) => 
                        i < worker.workDaysThisWeek ? worker.rating / 5 : 0
                    ),
                    borderColor: '#10B981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    tension: 0.4,
                    fill: true
                }
            ]
        };
    };

    // Admin-only function to delete profiles
    const deleteProfile = (workerId: string) => {
        if (!isAdmin) {
            alert('Admin access required');
            return;
        }
        
        if (window.confirm(`Are you sure you want to delete Worker ${workerId}'s profile?`)) {
            setWorkers(prevWorkers => prevWorkers.filter(w => w.id !== workerId));
            // In a real app, you would also delete from the database
            alert(`Worker ${workerId}'s profile has been deleted`);
        }
    };

    // Add new state for enhanced ML features
    const [crossValidationResults, setCrossValidationResults] = useState<CrossValidationResults | null>(null);
    const [bestHyperparameters, setBestHyperparameters] = useState<any>(null);
    const [rocCurve, setRocCurve] = useState<ROCPoint[]>([]);
    const [featureImportance, setFeatureImportance] = useState<{ feature: string; importance: number }[]>([]);
    const [selectedModel, setSelectedModel] = useState<'decision_tree' | 'logistic_regression'>('decision_tree');

    // Add state for ML results
    const [mlResults, setMlResults] = useState<MLResult | null>(null);
    const [selectedScenario, setSelectedScenario] = useState<keyof typeof testScenarios>('balanced');

    // Add function to run enhanced ML analysis
    const runEnhancedMLAnalysis = () => {
        // Prepare data
        const X = workers.map(worker => [
            worker.rating,
            worker.workDaysThisWeek,
            worker.recentWorkHistory.reduce((a, b) => a + b, 0) / worker.recentWorkHistory.length,
            worker.basePayRate
        ]);
        const y = workers.map(worker => worker.isActive ? 1 : 0);
        const featureNames = ['Rating', 'Work Days', 'Average History', 'Base Pay Rate'];

        // Run cross-validation
        const model = selectedModel === 'decision_tree' ? new DecisionTree() :
                      selectedModel === 'logistic_regression' ? new LogisticRegression() :
                      new KNN();
        const cvResults = kFoldCrossValidation(X, y, 5, model);
        setCrossValidationResults(cvResults);

        // Run hyperparameter tuning
        const paramGrid: HyperparameterGrid = {
            maxDepth: [3, 5, 7],
            minSamplesSplit: [2, 5, 10],
            learningRate: [0.001, 0.01, 0.1],
            numIterations: [100, 500, 1000],
            k: [3, 5, 7, 9]
        };
        const { bestParams } = gridSearch(X, y, selectedModel, paramGrid);
        setBestHyperparameters(bestParams);

        // Calculate ROC curve
        const yScore = model.predict(X);
        const rocPoints = calculateROCCurve(y, yScore);
        setRocCurve(rocPoints);

        // Calculate feature importance
        const importance = calculateFeatureImportance(X, y, featureNames);
        setFeatureImportance(importance);
    };

    // Add useEffect to run analysis when workers or selected model changes
    useEffect(() => {
        if (isAdmin) {
            runEnhancedMLAnalysis();
        }
    }, [workers, selectedModel, isAdmin]);

    // Update testMLAnalysis function
    const testMLAnalysis = () => {
        const scenario = testScenarios[selectedScenario];
        const results = analyzeWorkers(scenario.workers, selectedModel);
        setMlResults(results);
        
        // Show success message with scenario info
        alert(`ML Analysis completed for ${scenario.name}!\n${scenario.description}`);
    };

    return (
        <div className="p-6 bg-[#FDF6E3] min-h-screen">
            {/* Back Button */}
            <button
                onClick={() => navigate('/')}
                className="mb-6 flex items-center text-[#586E75] hover:text-[#B58900]"
            >
                <ArrowLeft size={20} className="mr-2" />
                Back to Home
            </button>

            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold text-[#586E75]">Test Dashboard</h1>
                <div className="flex gap-4">
                    <InfoButton
                        section="scoring"
                        onClick={() => setShowInfoModal('scoring')}
                    />
                    <InfoButton
                        section="payPrediction"
                        onClick={() => setShowInfoModal('payPrediction')}
                    />
                    {isAdmin && (
                        <InfoButton
                            section="performance"
                            onClick={() => setShowInfoModal('performance')}
                        />
                    )}
                </div>
            </div>

            {/* Admin-only Search Worker Section */}
            {isAdmin && (
                <div className="bg-[#EEE8D5] p-6 rounded-lg shadow mb-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-xl font-semibold text-[#586E75]">Worker Pay Prediction (Admin Only)</h2>
                    </div>
                    <div className="flex space-x-4">
                        <input
                            type="text"
                            value={searchWorker}
                            onChange={(e) => setSearchWorker(e.target.value)}
                            placeholder="Enter worker ID"
                            className="flex-1 p-2 border border-[#EEE8D5] rounded focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                        />
                        <button
                            onClick={predictPay}
                            className="px-4 py-2 bg-[#AC9D57] text-[#FDF6E3] rounded hover:bg-[#B58900]"
                        >
                            Predict Pay
                        </button>
                    </div>
                    {predictedPay && (
                        <div className="mt-4 p-4 bg-[#EEE8D5] rounded">
                            <p className="text-[#586E75]">Predicted Pay Rate: ${predictedPay.toFixed(2)}/hr</p>
                        </div>
                    )}
                </div>
            )}

            {/* ML Performance Metrics */}
            {isAdmin && (
                <div className="bg-[#EEE8D5] p-4 rounded-lg shadow">
                    <div className="flex items-center justify-between mb-2">
                        <h3 className="text-lg font-semibold text-[#586E75]">ML Model Accuracy</h3>
                    </div>
                    <div className="h-32">
                        <Bar
                            data={{
                                labels: ['Accuracy', 'Precision', 'Recall'],
                                datasets: [{
                                    label: 'Performance Metrics',
                                    data: [
                                        performanceMetrics.accuracy * 100,
                                        performanceMetrics.precision * 100,
                                        performanceMetrics.recall * 100
                                    ],
                                    backgroundColor: [
                                        'rgba(181, 137, 0, 0.8)',
                                        'rgba(133, 153, 0, 0.8)',
                                        'rgba(38, 139, 210, 0.8)'
                                    ]
                                }]
                            }}
                            options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                scales: {
                                    y: {
                                        beginAtZero: true,
                                        max: 100
                                    }
                                }
                            }}
                        />
                    </div>
                </div>
            )}

            {/* Controls */}
            <div className="bg-[#EEE8D5] p-6 rounded-lg shadow mb-6">
                <div className="flex space-x-4">
                    <button
                        onClick={simulateWorkDay}
                        className="px-4 py-2 bg-[#AC9D57] text-[#FDF6E3] rounded-md hover:bg-[#B58900]"
                    >
                        Simulate Work Day
                    </button>
                    <button
                        onClick={resetWeek}
                        className="px-4 py-2 bg-[#AC9D57] text-[#FDF6E3] rounded-md hover:bg-[#B58900]"
                    >
                        Reset Week
                    </button>
                </div>
                <div className="mt-4">
                    <label className="block text-sm font-medium text-[#586E75]">
                        Simulation Speed (ms)
                    </label>
                    <input
                        type="number"
                        value={simulationSpeed}
                        onChange={(e) => setSimulationSpeed(Number(e.target.value))}
                        className="mt-1 block w-32 rounded-md border-[#EEE8D5] shadow-sm focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                    />
                </div>
            </div>

            {/* Worker Selection */}
            <div className="bg-[#EEE8D5] p-6 rounded-lg shadow mb-6">
                <label className="block text-sm font-medium text-[#586E75] mb-2">
                    Select Worker
                </label>
                <select
                    value={selectedWorker}
                    onChange={(e) => setSelectedWorker(e.target.value)}
                    className="block w-full rounded-md border-[#EEE8D5] shadow-sm focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                >
                    {workers.map(worker => (
                        <option key={worker.id} value={worker.id}>
                            Worker {worker.id} (Rating: {worker.rating})
                        </option>
                    ))}
                </select>
            </div>

            {/* Worker Metrics with Delete Option for Admin */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
                {workers.map(worker => {
                    const { score, payRate } = getWorkerMetrics(worker);
                    return (
                        <div key={worker.id} className="bg-[#EEE8D5] p-4 rounded-lg shadow">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-lg font-semibold text-[#586E75]">Worker {worker.id}</h3>
                                <div className="flex items-center space-x-2">
                                    <InfoButton section="scoring" onClick={() => setShowInfoModal('scoring')} />
                                    {isAdmin && (
                                        <button
                                            onClick={() => deleteProfile(worker.id)}
                                            className="p-1 text-[#DC322F] hover:text-[#CB4B16]"
                                            title="Delete Profile"
                                        >
                                            🗑️
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="space-y-2 text-[#586E75]">
                                <p>Rating: {worker.rating}</p>
                                <p>Work Days: {worker.workDaysThisWeek}/4</p>
                                <p>Score: {score.toFixed(2)}</p>
                                <p>Pay Rate: ${payRate}/hr</p>
                                <p>Status: {worker.isActive ? 'Active' : 'Inactive'}</p>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Work Days Chart */}
            <div className="bg-[#EEE8D5] p-6 rounded-lg shadow mb-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold text-[#586E75]">Work Days This Week</h2>
                    <InfoButton section="performance" onClick={() => setShowInfoModal('performance')} />
                </div>
                <div className="h-64">
                    {getChartData() && (
                        <Line
                            data={getChartData()!}
                            options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                scales: {
                                    y: {
                                        beginAtZero: true,
                                        max: 1,
                                        ticks: {
                                            stepSize: 1
                                        }
                                    }
                                }
                            }}
                        />
                    )}
                </div>
            </div>

            {/* Notifications */}
            <div className="bg-[#EEE8D5] p-4 rounded-lg shadow mb-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold text-[#586E75]">Notifications</h2>
                    <InfoButton section="scoring" onClick={() => setShowInfoModal('scoring')} />
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.map((notification, index) => (
                        <div key={index} className="bg-[#FDF6E3] p-3 rounded-lg">
                            <p className="text-[#586E75]">{notification}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* ML Insights */}
            <div className="bg-[#EEE8D5] p-4 rounded-lg shadow mb-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold text-[#586E75]">ML Insights</h2>
                    <InfoButton section="payPrediction" onClick={() => setShowInfoModal('payPrediction')} />
                </div>
                <div className="space-y-2">
                    {mlInsights.map((insight, index) => (
                        <div key={index} className="bg-[#FDF6E3] p-3 rounded-lg">
                            <p className="text-[#586E75]">{insight}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Enhanced Charts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-[#EEE8D5] p-6 rounded-lg shadow">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-xl font-semibold text-[#586E75]">Work Pattern Analysis</h2>
                        <InfoButton section="performance" onClick={() => setShowInfoModal('performance')} />
                    </div>
                    <div className="h-64">
                        {getEnhancedChartData() && (
                            <Line
                                data={getEnhancedChartData()!}
                                options={{
                                    responsive: true,
                                    maintainAspectRatio: false,
                                    scales: {
                                        y: {
                                            beginAtZero: true,
                                            max: 1
                                        }
                                    }
                                }}
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Info Modal */}
            <MLTheoryModal
                section={showInfoModal}
                onClose={() => setShowInfoModal(null)}
                theory={mlTheory}
            />

            {/* Admin-only ML analysis section */}
            {isAdmin && (
                <div className="bg-[#EEE8D5] p-6 rounded-lg shadow mb-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-xl font-semibold text-[#586E75]">Advanced ML Analysis</h2>
                        <div className="flex items-center space-x-4">
                            <InfoButton section="performance" onClick={() => setShowInfoModal('performance')} />
                            <select
                                value={selectedScenario}
                                onChange={(e) => setSelectedScenario(e.target.value as keyof typeof testScenarios)}
                                className="rounded-md border-[#EEE8D5] shadow-sm focus:ring-2 focus:ring-[#B58900] focus:border-[#B58900] bg-[#FDF6E3] text-[#586E75]"
                            >
                                {Object.entries(testScenarios).map(([key, scenario]) => (
                                    <option key={key} value={key}>
                                        {scenario.name}
                                    </option>
                                ))}
                            </select>
                            <button
                                onClick={testMLAnalysis}
                                className="px-4 py-2 bg-[#AC9D57] text-[#FDF6E3] rounded hover:bg-[#B58900]"
                            >
                                Run ML Analysis
                            </button>
                        </div>
                    </div>

                    <div className="mb-4 p-4 bg-[#FDF6E3] rounded-lg border border-[#B58900]">
                        <h3 className="text-lg font-semibold text-[#586E75] mb-2">
                            {testScenarios[selectedScenario].name}
                        </h3>
                        <p className="text-[#586E75]">
                            {testScenarios[selectedScenario].description}
                        </p>
                    </div>

                    {mlResults && (
                        <div className="space-y-6">
                            {/* Model Metrics */}
                            <div className="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                                <h3 className="text-lg font-semibold text-[#586E75] mb-4">Model Performance</h3>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="p-3 bg-[#EEE8D5] rounded">
                                        <p className="text-sm text-[#586E75]">Accuracy</p>
                                        <p className="text-xl font-bold text-[#B58900]">
                                            {(mlResults.accuracy * 100).toFixed(2)}%
                                        </p>
                                    </div>
                                    <div className="p-3 bg-[#EEE8D5] rounded">
                                        <p className="text-sm text-[#586E75]">Precision</p>
                                        <p className="text-xl font-bold text-[#B58900]">
                                            {(mlResults.precision * 100).toFixed(2)}%
                                        </p>
                                    </div>
                                    <div className="p-3 bg-[#EEE8D5] rounded">
                                        <p className="text-sm text-[#586E75]">Recall</p>
                                        <p className="text-xl font-bold text-[#B58900]">
                                            {(mlResults.recall * 100).toFixed(2)}%
                                        </p>
                                    </div>
                                    <div className="p-3 bg-[#EEE8D5] rounded">
                                        <p className="text-sm text-[#586E75]">F1 Score</p>
                                        <p className="text-xl font-bold text-[#B58900]">
                                            {(mlResults.f1 * 100).toFixed(2)}%
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* ROC Curve */}
                            <div className="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                                <h3 className="text-lg font-semibold text-[#586E75] mb-4">ROC Curve (AUC: {mlResults.rocAuc.toFixed(3)})</h3>
                                <div className="h-64">
                                    <Line
                                        data={{
                                            labels: mlResults.rocCurve.map(point => point.threshold.toFixed(2)),
                                            datasets: [{
                                                label: 'ROC Curve',
                                                data: mlResults.rocCurve.map(point => ({
                                                    x: point.fpr,
                                                    y: point.tpr
                                                })),
                                                borderColor: '#B58900',
                                                backgroundColor: 'rgba(181, 137, 0, 0.1)',
                                                fill: true
                                            }]
                                        }}
                                        options={{
                                            responsive: true,
                                            maintainAspectRatio: false,
                                            scales: {
                                                x: {
                                                    title: {
                                                        display: true,
                                                        text: 'False Positive Rate'
                                                    }
                                                },
                                                y: {
                                                    title: {
                                                        display: true,
                                                        text: 'True Positive Rate'
                                                    }
                                                }
                                            }
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Feature Importance */}
                            <div className="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                                <h3 className="text-lg font-semibold text-[#586E75] mb-4">Feature Importance</h3>
                                <div className="h-64">
                                    <Bar
                                        data={{
                                            labels: mlResults.featureImportance.map(item => item.feature),
                                            datasets: [{
                                                label: 'Importance',
                                                data: mlResults.featureImportance.map(item => item.importance),
                                                backgroundColor: 'rgba(181, 137, 0, 0.8)'
                                            }]
                                        }}
                                        options={{
                                            responsive: true,
                                            maintainAspectRatio: false,
                                            indexAxis: 'y',
                                            scales: {
                                                x: {
                                                    title: {
                                                        display: true,
                                                        text: 'Importance Score'
                                                    }
                                                }
                                            }
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Confusion Matrix */}
                            <div className="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                                <h3 className="text-lg font-semibold text-[#586E75] mb-4">Confusion Matrix</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="p-3 bg-[#EEE8D5] rounded text-center">
                                        <p className="text-sm text-[#586E75]">True Negative</p>
                                        <p className="text-xl font-bold text-[#B58900]">
                                            {mlResults.confusionMatrix[0][0]}
                                        </p>
                                    </div>
                                    <div className="p-3 bg-[#EEE8D5] rounded text-center">
                                        <p className="text-sm text-[#586E75]">False Positive</p>
                                        <p className="text-xl font-bold text-[#B58900]">
                                            {mlResults.confusionMatrix[0][1]}
                                        </p>
                                    </div>
                                    <div className="p-3 bg-[#EEE8D5] rounded text-center">
                                        <p className="text-sm text-[#586E75]">False Negative</p>
                                        <p className="text-xl font-bold text-[#B58900]">
                                            {mlResults.confusionMatrix[1][0]}
                                        </p>
                                    </div>
                                    <div className="p-3 bg-[#EEE8D5] rounded text-center">
                                        <p className="text-sm text-[#586E75]">True Positive</p>
                                        <p className="text-xl font-bold text-[#B58900]">
                                            {mlResults.confusionMatrix[1][1]}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Analysis Conclusions */}
                            <div className="bg-[#FDF6E3] p-4 rounded-lg border border-[#B58900]">
                                <h3 className="text-lg font-semibold text-[#586E75] mb-4">Analysis Conclusions</h3>
                                <div className="space-y-6">
                                    {/* Work Distribution */}
                                    <div className="p-4 bg-[#EEE8D5] rounded">
                                        <div className="flex items-center justify-between mb-2">
                                            <h4 className="font-semibold text-[#586E75]">Work Distribution Analysis</h4>
                                            <span className={`px-2 py-1 rounded text-sm ${
                                                mlResults.conclusions.workDistribution.status === 'Optimal' 
                                                    ? 'bg-green-100 text-green-800' 
                                                    : 'bg-yellow-100 text-yellow-800'
                                            }`}>
                                                {mlResults.conclusions.workDistribution.status}
                                            </span>
                                        </div>
                                        <p className="text-[#586E75] mb-2">{mlResults.conclusions.workDistribution.message}</p>
                                        <p className="text-sm text-[#B58900] font-medium">{mlResults.conclusions.workDistribution.recommendation}</p>
                                    </div>

                                    {/* Pay Adjustment */}
                                    <div className="p-4 bg-[#EEE8D5] rounded">
                                        <div className="flex items-center justify-between mb-2">
                                            <h4 className="font-semibold text-[#586E75]">Pay Adjustment Analysis</h4>
                                            <span className={`px-2 py-1 rounded text-sm ${
                                                mlResults.conclusions.payAdjustment.status === 'Active' 
                                                    ? 'bg-green-100 text-green-800' 
                                                    : 'bg-yellow-100 text-yellow-800'
                                            }`}>
                                                {mlResults.conclusions.payAdjustment.status}
                                            </span>
                                        </div>
                                        <p className="text-[#586E75] mb-2">{mlResults.conclusions.payAdjustment.message}</p>
                                        <p className="text-sm text-[#B58900] font-medium">{mlResults.conclusions.payAdjustment.recommendation}</p>
                                    </div>

                                    {/* Overall Efficiency */}
                                    <div className="p-4 bg-[#EEE8D5] rounded">
                                        <div className="flex items-center justify-between mb-2">
                                            <h4 className="font-semibold text-[#586E75]">System Efficiency</h4>
                                            <div className="flex items-center">
                                                <span className="text-lg font-bold text-[#B58900] mr-2">
                                                    {mlResults.conclusions.overallEfficiency.score.toFixed(1)}%
                                                </span>
                                                <div className="w-32 bg-gray-200 rounded-full h-2.5">
                                                    <div 
                                                        className="h-2.5 rounded-full" 
                                                        style={{ 
                                                            width: `${mlResults.conclusions.overallEfficiency.score}%`,
                                                            backgroundColor: mlResults.conclusions.overallEfficiency.score >= 100 
                                                                ? '#10B981' 
                                                                : mlResults.conclusions.overallEfficiency.score >= 75 
                                                                    ? '#F59E0B' 
                                                                    : '#EF4444'
                                                        }}
                                                    ></div>
                                                </div>
                                            </div>
                                        </div>
                                        <p className="text-[#586E75] mb-2">{mlResults.conclusions.overallEfficiency.message}</p>
                                        <p className="text-sm text-[#B58900] font-medium">{mlResults.conclusions.overallEfficiency.recommendation}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default TestDashboard; 