from pydantic import BaseModel, Field


class PortfolioAnalyticsInput(BaseModel):
    total_units: int = Field(..., ge=0)
    occupied_units: int = Field(..., ge=0)
    annual_gross_rent_inr: float = Field(..., ge=0)
    property_valuation_inr: float = Field(..., gt=0)
    arrears_inr: float = Field(0.0, ge=0)
    maintenance_cost_inr: float = Field(0.0, ge=0)
    assumed_cap_rate_pct: float = Field(3.5, gt=0.5, le=20.0)


class PortfolioAnalyticsOutput(BaseModel):
    source: str = "python-fastapi"
    occupancy_rate_pct: float
    vacancy_rate_pct: float
    gross_rental_yield_pct: float
    net_rental_yield_pct: float
    arrears_to_annual_rent_pct: float
    maintenance_to_rent_pct: float
    estimated_income_valuation_inr: float
    valuation_variance_pct: float
    assumptions: dict


def compute_portfolio_analytics(payload: PortfolioAnalyticsInput) -> PortfolioAnalyticsOutput:
    if payload.occupied_units > payload.total_units:
        raise ValueError("occupied_units cannot exceed total_units")

    occupancy = (payload.occupied_units / payload.total_units * 100.0) if payload.total_units > 0 else 0.0
    vacancy = 100.0 - occupancy if payload.total_units > 0 else 0.0

    gross_yield = (payload.annual_gross_rent_inr / payload.property_valuation_inr) * 100.0
    net_operating_income = max(0.0, payload.annual_gross_rent_inr - payload.maintenance_cost_inr)
    net_yield = (net_operating_income / payload.property_valuation_inr) * 100.0

    arrears_ratio = (
        (payload.arrears_inr / payload.annual_gross_rent_inr) * 100.0
        if payload.annual_gross_rent_inr > 0
        else 0.0
    )
    maint_ratio = (
        (payload.maintenance_cost_inr / payload.annual_gross_rent_inr) * 100.0
        if payload.annual_gross_rent_inr > 0
        else 0.0
    )

    # Income capitalization valuation indicator: NOI / cap_rate
    cap_rate_dec = payload.assumed_cap_rate_pct / 100.0
    estimated_val = net_operating_income / cap_rate_dec if net_operating_income > 0 else payload.property_valuation_inr
    variance_pct = ((estimated_val - payload.property_valuation_inr) / payload.property_valuation_inr) * 100.0

    return PortfolioAnalyticsOutput(
        occupancy_rate_pct=round(occupancy, 2),
        vacancy_rate_pct=round(vacancy, 2),
        gross_rental_yield_pct=round(gross_yield, 2),
        net_rental_yield_pct=round(net_yield, 2),
        arrears_to_annual_rent_pct=round(arrears_ratio, 2),
        maintenance_to_rent_pct=round(maint_ratio, 2),
        estimated_income_valuation_inr=round(estimated_val, 2),
        valuation_variance_pct=round(variance_pct, 2),
        assumptions={
            "cap_rate_pct": payload.assumed_cap_rate_pct,
            "valuation_method": "Direct Income Capitalization (NOI / Cap Rate)",
            "currency": "INR",
        },
    )
