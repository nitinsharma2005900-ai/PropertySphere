from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
from .analytics import PortfolioAnalyticsInput, PortfolioAnalyticsOutput, compute_portfolio_analytics
from .geospatial import GeoPropertyItem, GeoSearchRequest, GeoSearchResultItem, compute_area_analytics, search_within_radius

app = FastAPI(
    title="PropertySphere Analytics & Geospatial Service",
    version="1.0.0",
    description="Python FastAPI service for portfolio analytics (occupancy, yield, arrears, valuation) and Haversine geospatial search.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "propertysphere-analytics"}


@app.post("/api/v1/analytics/portfolio", response_model=PortfolioAnalyticsOutput)
def portfolio_analytics(payload: PortfolioAnalyticsInput):
    try:
        return compute_portfolio_analytics(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/geo/search", response_model=List[GeoSearchResultItem])
def geo_search(payload: GeoSearchRequest):
    return search_within_radius(payload)


class AreaAnalyticsRequest(BaseModel):
    items: List[GeoPropertyItem]


@app.post("/api/v1/geo/area-analytics")
def area_analytics(payload: AreaAnalyticsRequest):
    return {"areas": compute_area_analytics(payload.items)}
