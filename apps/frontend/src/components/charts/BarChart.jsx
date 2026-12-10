'use client';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export function BarChart({ data, labels, title }) {
  const chartData = {
    labels,
    datasets: [
      {
        label: title || 'Dados',
        data,
        backgroundColor: '#0f766e',
        borderColor: '#115e59',
        borderWidth: 1,
        borderRadius: 6,
        borderSkipped: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      title: {
        display: !!title,
        text: title,
        font: {
          family: 'Inter',
          size: 14,
          weight: '600',
        },
        color: '#193b3a',
        padding: { bottom: 16 },
      },
      tooltip: {
        backgroundColor: '#193b3a',
        titleFont: { family: 'Inter', size: 13 },
        bodyFont: { family: 'Inter', size: 12 },
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          font: { family: 'Inter', size: 12 },
          color: '#6b7280',
        },
      },
      y: {
        grid: {
          color: '#e7ece8',
        },
        ticks: {
          font: { family: 'Inter', size: 12 },
          color: '#6b7280',
        },
        border: {
          display: false,
        },
      },
    },
  };

  return (
    <div className="w-full h-64">
      <Bar data={chartData} options={options} />
    </div>
  );
}
