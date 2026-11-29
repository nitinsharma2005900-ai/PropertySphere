import math
from typing import List, Optional
from pydantic import BaseModel, Field

EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = math.sin(d_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(EARTH_RADIUS_KM * c, 3)


class GeoPropertyItem(BaseModel):
    id: str
    name: str
    city: str
    locality: str
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    monthly_rent_inr: float = Field(..., gt=0)
    area_sq_ft: int = Field(..., gt=0)
    bhk: int = Field(..., ge=1)


class GeoSearchRequest(BaseModel):
    center_lat: float = Field(..., ge=-90, le=90)
    center_lon: float = Field(..., ge=-180, le=180)
    radius_km: float = Field(15.0, ge=0, le=500)
    min_rent_inr: Optional[float] = Field(None, ge=0)
    max_rent_inr: Optional[float] = Field(None, ge=0)
    bhk: Optional[int] = Field(None, ge=1)
    items: List[GeoPropertyItem]


class GeoSearchResultItem(GeoPropertyItem):
    distance_km: float
    rent_per_sq_ft_inr: float


def search_within_radius(req: GeoSearchRequest) -> List[GeoSearchResultItem]:
    results: List[GeoSearchResultItem] = []
    for item in req.items:
        if req.min_rent_inr is not None and item.monthly_rent_inr < req.min_rent_inr:
            continue
        if req.max_rent_inr is not None and item.monthly_rent_inr > req.max_rent_inr:
            continue
        if req.bhk is not None and item.bhk != req.bhk:
            continue

        dist = haversine_km(req.center_lat, req.center_lon, item.latitude, item.longitude)
        if dist <= req.radius_km:
            results.append(
                GeoSearchResultItem(
                    **item.model_dump(),
                    distance_km=dist,
                    rent_per_sq_ft_inr=round(item.monthly_rent_inr / item.area_sq_ft, 2),
                )
            )
    results.sort(key=lambda x: x.distance_km)
    return results


def compute_area_analytics(items: List[GeoPropertyItem]) -> list[dict]:
    groups: dict[str, list[GeoPropertyItem]] = {}
    for item in items:
        key = f"{item.city} - {item.locality}"
        groups.setdefault(key, []).append(item)

    summary = []
    for area, props in groups.items():
        rents = [p.monthly_rent_inr for p in props]
        rent_psf = [p.monthly_rent_inr / p.area_sq_ft for p in props]
        summary.append(
            {
                "area": area,
                "city": props[0].city,
                "locality": props[0].locality,
                "unit_count": len(props),
                "avg_rent_inr": round(sum(rents) / len(rents), 2),
                "min_rent_inr": round(min(rents), 2),
                "max_rent_inr": round(max(rents), 2),
                "avg_rent_per_sq_ft_inr": round(sum(rent_psf) / len(rent_psf), 2),
            }
        )
    summary.sort(key=lambda x: x["avg_rent_inr"], reverse=True)
    return summary
