import { useState } from 'react';
import type { NutritionInfo } from '../types';
import { scaleNutrition } from '../utils/scaling';

interface NutritionChartProps {
  nutritionPerServing: NutritionInfo;
  servings: number;
  dishName: string;
}

const DAILY_VALUES = {
  calories: 2000,
  protein: 50,
  carbs: 275,
  fat: 78,
  fiber: 28,
  sodium: 2300,
};

export function NutritionChart({
  nutritionPerServing,
  servings,
  dishName,
}: NutritionChartProps) {
  const [mode, setMode] = useState<'per-person' | 'total'>('per-person');

  const multiplier = mode === 'per-person' ? 1 : servings;
  const active = scaleNutrition(nutritionPerServing, multiplier);

  // Macro calorie distribution (4 kcal/g protein, 4 kcal/g carbs, 9 kcal/g fat)
  const proteinCals = nutritionPerServing.protein * 4;
  const carbCals = nutritionPerServing.carbs * 4;
  const fatCals = nutritionPerServing.fat * 9;
  const totalMacroCals = Math.max(1, proteinCals + carbCals + fatCals);

  const proteinPct = Math.round((proteinCals / totalMacroCals) * 100);
  const carbsPct = Math.round((carbCals / totalMacroCals) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  // SVG Donut math
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const proteinDash = (proteinPct / 100) * circumference;
  const carbsDash = (carbsPct / 100) * circumference;
  const fatDash = (fatPct / 100) * circumference;

  const nutrientRows = [
    {
      label: 'Protein',
      value: `${active.protein} g`,
      dv: Math.round((active.protein / DAILY_VALUES.protein) * 100),
      barColor: 'bg-[#2E5E36]',
    },
    {
      label: 'Carbohydrates',
      value: `${active.carbs} g`,
      dv: Math.round((active.carbs / DAILY_VALUES.carbs) * 100),
      barColor: 'bg-[#C84B14]',
    },
    {
      label: 'Total Fat',
      value: `${active.fat} g`,
      dv: Math.round((active.fat / DAILY_VALUES.fat) * 100),
      barColor: 'bg-[#B7791F]',
    },
    {
      label: 'Dietary Fiber',
      value: `${active.fiber} g`,
      dv: Math.round((active.fiber / DAILY_VALUES.fiber) * 100),
      barColor: 'bg-[#3F7D4C]',
    },
    {
      label: 'Sodium',
      value: `${active.sodium} mg`,
      dv: Math.round((active.sodium / DAILY_VALUES.sodium) * 100),
      barColor: 'bg-[#7A6F66]',
    },
  ];

  return (
    <section
      aria-label={`Nutrition chart for ${dishName}`}
      className="bg-white border border-[#E5E2DC] rounded-xl p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E2DC]">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#1C1510]">
            Nutrition Chart
          </h3>
          <p className="text-xs text-[#63584F] mt-0.5">
            {mode === 'per-person'
              ? 'Values per 1 person serving · % Daily Value (2,000 kcal basis)'
              : `Total cooked batch for ${servings} ${servings === 1 ? 'person' : 'persons'}`}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Nutrition serving display"
          className="inline-flex items-center p-1 bg-[#F3F2EE] rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'per-person'}
            onClick={() => setMode('per-person')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'per-person'
                ? 'bg-white text-[#1C1510] shadow-xs font-semibold'
                : 'text-[#63584F] hover:text-[#1C1510]'
            }`}
          >
            Per Person
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'total'}
            onClick={() => setMode('total')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'total'
                ? 'bg-white text-[#1C1510] shadow-xs font-semibold'
                : 'text-[#63584F] hover:text-[#1C1510]'
            }`}
          >
            Total ({servings} {servings === 1 ? 'Person' : 'Persons'})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 pt-5 items-center">
        {/* Macro Donut Chart */}
        <div className="sm:col-span-5 flex flex-col items-center">
          <div className="relative w-32 h-32">
            <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="#F3F2EE"
                strokeWidth="12"
              />
              {/* Carbs arc */}
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="#C84B14"
                strokeWidth="12"
                strokeDasharray={`${carbsDash} ${circumference}`}
                strokeDashoffset={0}
              />
              {/* Protein arc */}
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="#2E5E36"
                strokeWidth="12"
                strokeDasharray={`${proteinDash} ${circumference}`}
                strokeDashoffset={-carbsDash}
              />
              {/* Fat arc */}
              <circle
                cx="55"
                cy="55"
                r={radius}
                fill="none"
                stroke="#B7791F"
                strokeWidth="12"
                strokeDasharray={`${fatDash} ${circumference}`}
                strokeDashoffset={-(carbsDash + proteinDash)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono tabular-nums text-xl font-semibold text-[#1C1510] leading-none">
                {active.calories}
              </span>
              <span className="text-[11px] text-[#63584F] mt-1">kcal</span>
            </div>
          </div>

          <div className="w-full grid grid-cols-3 gap-2 mt-4 text-center border-t border-[#F3F2EE] pt-3">
            <div>
              <p className="text-[11px] text-[#63584F]">Carbs</p>
              <p className="font-mono tabular-nums text-xs font-semibold text-[#C84B14]">
                {carbsPct}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#63584F]">Protein</p>
              <p className="font-mono tabular-nums text-xs font-semibold text-[#2E5E36]">
                {proteinPct}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#63584F]">Fat</p>
              <p className="font-mono tabular-nums text-xs font-semibold text-[#B7791F]">
                {fatPct}%
              </p>
            </div>
          </div>
        </div>

        {/* Nutrient Progress Table */}
        <div className="sm:col-span-7 space-y-3">
          {nutrientRows.map((row) => {
            const clampedBar = Math.min(100, Math.max(4, row.dv));
            return (
              <div key={row.label}>
                <div className="flex items-baseline justify-between text-xs mb-1">
                  <span className="font-medium text-[#1C1510]">{row.label}</span>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="font-semibold text-[#1C1510]">{row.value}</span>
                    <span className="text-[#63584F] w-11 text-right">{row.dv}% DV</span>
                  </div>
                </div>
                <div className="h-2 w-full bg-[#F3F2EE] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${row.barColor}`}
                    style={{ width: `${clampedBar}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
