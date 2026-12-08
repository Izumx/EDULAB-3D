// Loading screen while a lab's code downloads: the EduLab cube with orbiting electrons and a shimmer bar.
import React from 'react';

export function Loader({ text }) {
    return (
        <div className="loading-screen" role="status">
            <div className="loader-atom" aria-hidden="true">
                <svg viewBox="0 0 64 64" width="96" height="96">
                    <path d="M32 18 L44 25 L32 32 L20 25 Z" fill="#22d3ee" />
                    <path d="M20 25 L32 32 V46 L20 39 Z" fill="#a78bfa" />
                    <path d="M44 25 L32 32 V46 L44 39 Z" fill="#4ade80" />
                </svg>
                <span className="loader-orbit o1"><i /></span>
                <span className="loader-orbit o2"><i /></span>
                <span className="loader-orbit o3"><i /></span>
            </div>
            <p>{text}</p>
            <div className="loader-bar" aria-hidden="true"><span /></div>
        </div>
    );
}
