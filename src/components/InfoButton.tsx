import React from 'react';
import { Info } from 'lucide-react';

type MLTheorySection = 'scoring' | 'payPrediction' | 'performance';

interface InfoButtonProps {
    section: MLTheorySection;
    onClick: () => void;
}

export const InfoButton: React.FC<InfoButtonProps> = ({ section, onClick }) => {
    return (
        <button
            onClick={onClick}
            className="p-1 text-gray-500 hover:text-gray-700"
            title={`Learn more about ${section}`}
        >
            <Info size={16} />
        </button>
    );
}; 