from fastapi import APIRouter

from app.platform.module import Module

MODULE = Module(name="mcp", prefix="", router=APIRouter())
