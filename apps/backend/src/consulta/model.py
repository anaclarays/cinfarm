from datetime import datetime

from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from ..conf_database import db


class ConsultaModel(db.Model):
    __tablename__ = "consulta"

    consulta_id: Mapped[int] = mapped_column(primary_key=True)
    responsavel_atendimento_id: Mapped[int] = mapped_column(
        ForeignKey("responsavel_atendimento.id")
    )
    estabelecimento_id: Mapped[int] = mapped_column(
        ForeignKey("estabelecimento.estabelecimento_id")
    )
    supervisor_cpf: Mapped[str | None] = mapped_column(
        ForeignKey("profissional_saude.cpf"), nullable=True
    )
    paciente_cpf: Mapped[str | None] = mapped_column(
        ForeignKey("paciente.cpf")
    )
    data_realizacao: Mapped[datetime] = mapped_column(
        DateTime(timezone=True)
    )