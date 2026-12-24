import numpy as np
import pytest

from mc2048.game import merge_line


@pytest.mark.parametrize(
    ("line", "expected", "reward"),
    [
        ([2, 2, 2, 2], [4, 4, 0, 0], 8),
        ([4, 4, 8, 0], [8, 8, 0, 0], 8),
        ([2, 0, 2, 4], [4, 4, 0, 0], 4),
        ([2, 2, 2, 0], [4, 2, 0, 0], 4),
        ([2, 4, 2, 4], [2, 4, 2, 4], 0),
        ([0, 0, 0, 0], [0, 0, 0, 0], 0),
    ],
)
def test_merge_line(line, expected, reward):
    result, got = merge_line(np.array(line, dtype=np.int64))
    assert result.tolist() == expected
    assert got == reward