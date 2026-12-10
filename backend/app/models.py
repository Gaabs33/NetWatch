from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Target(Base):
    __tablename__ = "targets"
    __table_args__ = (UniqueConstraint("address", "port"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    address: Mapped[str]
    port: Mapped[int | None]

    @property
    def protocol(self) -> str:
        return "icmp" if self.port is None else "tcp"


class CheckResult(Base):
    __tablename__ = "check_results"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    target_id: Mapped[int] = mapped_column(ForeignKey("targets.id"))
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    available: Mapped[bool | None]
    latency_ms: Mapped[float | None]
    packet_loss_pct: Mapped[float | None]
    probe_error: Mapped[str | None]
