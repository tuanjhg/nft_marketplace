'use client';

import { useEffect, useState } from 'react';

interface CountdownTimerProps {
  endTime: number; // Unix timestamp in seconds
  onExpire?: () => void;
  className?: string;
}

export function CountdownTimer({
  endTime,
  onExpire,
  className = '',
}: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    total: number;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 });

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = Math.floor(Date.now() / 1000);
      const diff = endTime - now;

      if (diff <= 0) {
        if (onExpire) onExpire();
        return { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
      }

      return {
        days: Math.floor(diff / 86400),
        hours: Math.floor((diff % 86400) / 3600),
        minutes: Math.floor((diff % 3600) / 60),
        seconds: diff % 60,
        total: diff,
      };
    };

    setTimeLeft(calculateTimeLeft());

    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(timer);
  }, [endTime, onExpire]);

  if (timeLeft.total <= 0) {
    return <span className={`text-red-500 ${className}`}>Expired</span>;
  }

  // For short countdowns (under 1 hour), show minutes:seconds
  if (timeLeft.total < 3600) {
    return (
      <span className={`font-mono ${className}`}>
        {String(timeLeft.minutes).padStart(2, '0')}:
        {String(timeLeft.seconds).padStart(2, '0')}
      </span>
    );
  }

  // For countdowns under 24 hours, show hours:minutes:seconds
  if (timeLeft.total < 86400) {
    return (
      <span className={`font-mono ${className}`}>
        {String(timeLeft.hours).padStart(2, '0')}:
        {String(timeLeft.minutes).padStart(2, '0')}:
        {String(timeLeft.seconds).padStart(2, '0')}
      </span>
    );
  }

  // For longer countdowns, show days
  return (
    <span className={className}>
      {timeLeft.days}d {timeLeft.hours}h {timeLeft.minutes}m
    </span>
  );
}

// Auction countdown with urgency styling
interface AuctionCountdownProps {
  endTime: number;
  onExpire?: () => void;
}

export function AuctionCountdown({ endTime, onExpire }: AuctionCountdownProps) {
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = Math.floor(Date.now() / 1000);
      return Math.max(0, endTime - now);
    };

    setTimeLeft(calculateTimeLeft());

    const timer = setInterval(() => {
      const left = calculateTimeLeft();
      setTimeLeft(left);
      if (left === 0 && onExpire) onExpire();
    }, 1000);

    return () => clearInterval(timer);
  }, [endTime, onExpire]);

  // Determine urgency color
  const getUrgencyClass = () => {
    if (timeLeft === 0) return 'text-red-500';
    if (timeLeft < 60) return 'text-red-400 animate-pulse'; // Under 1 min
    if (timeLeft < 300) return 'text-orange-400'; // Under 5 min
    if (timeLeft < 600) return 'text-yellow-400'; // Under 10 min
    return 'text-green-400';
  };

  return (
    <div className="flex items-center gap-2">
      <svg
        className={`w-4 h-4 ${getUrgencyClass()}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <CountdownTimer
        endTime={endTime}
        onExpire={onExpire}
        className={getUrgencyClass()}
      />
    </div>
  );
}
