'use client';

interface ProgressBarProps {
  value: number; // 0-100
  max?: number;
  showLabel?: boolean;
  label?: string;
  color?: 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gradient';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  showLabel = false,
  label,
  color = 'blue',
  size = 'md',
  className = '',
}: ProgressBarProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  const sizeClasses = {
    sm: 'h-1',
    md: 'h-2',
    lg: 'h-3',
  };

  const colorClasses = {
    blue: 'bg-blue-500',
    green: 'bg-green-500',
    yellow: 'bg-yellow-500',
    red: 'bg-red-500',
    purple: 'bg-purple-500',
    gradient: 'bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500',
  };

  return (
    <div className={className}>
      {(showLabel || label) && (
        <div className="flex justify-between text-sm mb-1">
          <span className="text-gray-400">{label}</span>
          {showLabel && <span className="text-gray-300">{percentage.toFixed(1)}%</span>}
        </div>
      )}
      <div className={`bg-gray-700 rounded-full overflow-hidden ${sizeClasses[size]}`}>
        <div
          className={`${colorClasses[color]} ${sizeClasses[size]} rounded-full transition-all duration-300`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

// Health bar for loans - changes color based on health
interface LoanHealthBarProps {
  healthFactor: number; // 1.0 = 100%, below 1.0 is at risk
  className?: string;
}

export function LoanHealthBar({ healthFactor, className = '' }: LoanHealthBarProps) {
  const percentage = Math.min(200, healthFactor * 100);

  const getColor = () => {
    if (healthFactor < 1.0) return 'bg-red-500';
    if (healthFactor < 1.2) return 'bg-orange-500';
    if (healthFactor < 1.5) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const getLabel = () => {
    if (healthFactor < 1.0) return 'At Risk';
    if (healthFactor < 1.2) return 'Warning';
    if (healthFactor < 1.5) return 'Fair';
    return 'Healthy';
  };

  return (
    <div className={className}>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-400">Health Factor</span>
        <span className={healthFactor < 1.0 ? 'text-red-400' : 'text-gray-300'}>
          {healthFactor.toFixed(2)}x - {getLabel()}
        </span>
      </div>
      <div className="bg-gray-700 rounded-full overflow-hidden h-2">
        <div
          className={`${getColor()} h-2 rounded-full transition-all duration-300`}
          style={{ width: `${Math.min(100, percentage / 2)}%` }}
        />
      </div>
    </div>
  );
}

// Collateral progress for rentals
interface CollateralBarProps {
  deposited: bigint;
  used: bigint;
  className?: string;
}

export function CollateralBar({ deposited, used, className = '' }: CollateralBarProps) {
  const remaining = deposited > used ? deposited - used : 0n;
  const percentage = deposited > 0n ? Number((remaining * 100n) / deposited) : 0;

  const getColor = () => {
    if (percentage < 10) return 'bg-red-500';
    if (percentage < 25) return 'bg-orange-500';
    if (percentage < 50) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <div className={className}>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-400">Collateral Remaining</span>
        <span className={percentage < 10 ? 'text-red-400' : 'text-gray-300'}>
          {percentage.toFixed(1)}%
        </span>
      </div>
      <div className="bg-gray-700 rounded-full overflow-hidden h-2">
        <div
          className={`${getColor()} h-2 rounded-full transition-all duration-300`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

// Auction progress (time-based)
interface AuctionProgressProps {
  startTime: number;
  endTime: number;
  className?: string;
}

export function AuctionProgress({ startTime, endTime, className = '' }: AuctionProgressProps) {
  const now = Math.floor(Date.now() / 1000);
  const total = endTime - startTime;
  const elapsed = Math.max(0, now - startTime);
  const percentage = total > 0 ? Math.min(100, (elapsed / total) * 100) : 100;

  return (
    <div className={className}>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-400">Auction Progress</span>
        <span className="text-gray-300">{percentage.toFixed(0)}%</span>
      </div>
      <div className="bg-gray-700 rounded-full overflow-hidden h-2">
        <div
          className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
