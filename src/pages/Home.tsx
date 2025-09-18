import React from 'react';
import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-6 py-16 flex flex-col items-center justify-center">
        <h1 className="text-4xl font-bold text-olive-800 mb-8">
          Welcome to Pay-Day
        </h1>
        <div className="flex gap-4 mb-8">
          <Link
            to="/signup-worker"
            className="px-6 py-3 bg-olive-600 text-white rounded-lg hover:bg-olive-700 transition-colors shadow-lg hover:shadow-olive-400/50"
          >
            I'm a Worker
          </Link>
          <Link
            to="/signup-client"
            className="px-6 py-3 bg-olive-600 text-white rounded-lg hover:bg-olive-700 transition-colors shadow-lg hover:shadow-olive-400/50"
          >
            I'm Hiring
          </Link>
        </div>
        <div className="mb-16">
          <Link
            to="/login"
            className="text-olive-600 hover:text-olive-700 hover:underline font-bold"
          >
            Already have an account? Login
          </Link>
        </div>

        {/* Trusted by Leading Companies Section */}
        <div className="w-full max-w-4xl">
          <h2 className="text-center text-2xl font-semibold text-olive-800 mb-12">
            Trusted by Leading Companies
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 items-center justify-items-center">
            <img 
              src="/src/assets/company-logos/tata.png" 
              alt="Tata" 
              className="h-12 w-auto grayscale hover:grayscale-0 transition-all hover:scale-105 duration-300"
            />
            <img 
              src="/src/assets/company-logos/reliance.png" 
              alt="Reliance" 
              className="h-12 w-auto grayscale hover:grayscale-0 transition-all hover:scale-105 duration-300"
            />
            <img 
              src="/src/assets/company-logos/adani.png" 
              alt="Adani" 
              className="h-12 w-auto grayscale hover:grayscale-0 transition-all hover:scale-105 duration-300"
            />
            <img 
              src="/src/assets/company-logos/mahindra.png" 
              alt="Mahindra" 
              className="h-12 w-auto grayscale hover:grayscale-0 transition-all hover:scale-105 duration-300"
            />
          </div>
        </div>
      </div>
    </div>      
  );
}
