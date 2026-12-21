package DAO;

import jakarta.persistence.EntityManager;

import java.util.List;

public class GenericDao<T> {
    protected final EntityManager em;
    protected final Class<T> type;

    public GenericDao(EntityManager em, Class<T> type) {
        this.em = em;
        this.type = type;
    }

    public T find(Object id) { return id == null ? null : em.find(type, id); }
    public void persist(T e) { em.persist(e); }
    public void remove(T e) { em.remove(e); }

    public List<T> findAll() {
        return em.createQuery("select e from " + type.getSimpleName() + " e", type).getResultList();
    }

    public long count() {
        return em.createQuery("select count(e) from " + type.getSimpleName() + " e", Long.class).getSingleResult();
    }

    protected static <X> X first(List<X> l) { return l.isEmpty() ? null : l.get(0); }
}
