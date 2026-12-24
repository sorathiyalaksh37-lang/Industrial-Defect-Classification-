"""Tests for app/backend/memory_bank_manager.py (read-only on real banks)."""

from pathlib import Path
import numpy as np
import pytest
import torch

from app.backend.config import BackendSettings, SUPPORTED_CATEGORIES
from app.backend.memory_bank_manager import MemoryBankError, PatchCoreMemoryBankManager


def test_all_15_categories_discoverable_and_loadable():
    mgr = PatchCoreMemoryBankManager(BackendSettings.from_env({}))
    cats = mgr.list_categories()
    assert len(cats) == 15
    assert set(cats) == set(SUPPORTED_CATEGORIES)

    for cat in cats:
        assert mgr.category_exists(cat) is True
        bank = mgr.get_memory_bank(cat)
        assert bank.ndim == 2
        assert bank.shape[0] > 0
        assert bank.shape[1] == 1536
        assert bank.dtype == torch.float32
        assert bank.device.type == "cpu"
        assert bool(torch.isfinite(bank).all().item()) is True


def test_npy_and_pt_loading_both_work_and_use_cache():
    mgr = PatchCoreMemoryBankManager(BackendSettings.from_env({}))
    # .npy category
    b1 = mgr.get_memory_bank("bottle")
    b2 = mgr.get_memory_bank("bottle")
    assert b1 is b2
    assert mgr.get_load_count("bottle") == 1
    assert mgr.get_bank_path("bottle").suffix == ".npy"

    # .pt category
    c1 = mgr.get_memory_bank("cable")
    c2 = mgr.get_memory_bank("cable")
    assert c1 is c2
    assert mgr.get_load_count("cable") == 1
    assert mgr.get_bank_path("cable").suffix == ".pt"


def test_unknown_category_raises_error():
    mgr = PatchCoreMemoryBankManager(BackendSettings.from_env({}))
    assert mgr.category_exists("unknown_part") is False
    with pytest.raises(MemoryBankError, match="Unknown category"):
        mgr.get_memory_bank("unknown_part")


def _make_temp_mgr(tmp_path: Path, category: str = "bottle") -> tuple[PatchCoreMemoryBankManager, Path]:
    cdir = tmp_path / category / "patchcore"
    cdir.mkdir(parents=True, exist_ok=True)
    settings = BackendSettings(memory_bank_base_dir=tmp_path)
    return PatchCoreMemoryBankManager(settings), cdir


def test_rejects_wrong_feature_dim(tmp_path: Path):
    mgr, cdir = _make_temp_mgr(tmp_path)
    np.save(cdir / "memory_bank.npy", np.zeros((10, 512), dtype=np.float32))
    with pytest.raises(MemoryBankError, match="feature dim mismatch"):
        mgr.get_memory_bank("bottle")


def test_rejects_empty_bank(tmp_path: Path):
    mgr, cdir = _make_temp_mgr(tmp_path)
    np.save(cdir / "memory_bank.npy", np.zeros((0, 1536), dtype=np.float32))
    with pytest.raises(MemoryBankError, match="empty"):
        mgr.get_memory_bank("bottle")


def test_rejects_nan_and_inf(tmp_path: Path):
    mgr, cdir = _make_temp_mgr(tmp_path)
    arr = np.zeros((5, 1536), dtype=np.float32)
    arr[0, 0] = np.nan
    np.save(cdir / "memory_bank.npy", arr)
    with pytest.raises(MemoryBankError, match="NaN or Inf"):
        mgr.get_memory_bank("bottle")

    mgr2, cdir2 = _make_temp_mgr(tmp_path, "grid")
    arr2 = np.zeros((5, 1536), dtype=np.float32)
    arr2[2, 7] = np.inf
    np.save(cdir2 / "memory_bank.npy", arr2)
    with pytest.raises(MemoryBankError, match="NaN or Inf"):
        mgr2.get_memory_bank("grid")
